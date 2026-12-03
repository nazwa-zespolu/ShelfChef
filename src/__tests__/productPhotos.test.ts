import {PermissionsAndroid, Platform} from 'react-native';
import {
  getCameraPermissionsAsync,
  launchCameraAsync,
  launchImageLibraryAsync,
  requestCameraPermissionsAsync,
} from 'expo-image-picker';
import {selectProductPhoto} from '../infrastructure/productPhotos';
import {copyFile, createDirectory, storedPhotoPath} from '../test-support/photoFileSystem';
import {cameraPermission, cancelledPhoto, pickedPhoto} from '../test-support/photoPicker';

describe('Product photo selection', () => {
  const check = jest.mocked(getCameraPermissionsAsync);
  const request = jest.mocked(requestCameraPermissionsAsync);
  const launchCamera = jest.mocked(launchCameraAsync);
  const launchLibrary = jest.mocked(launchImageLibraryAsync);

  beforeEach(() => {
    check.mockReset().mockResolvedValue(cameraPermission(true));
    request.mockReset().mockResolvedValue(cameraPermission(true));
    launchCamera.mockReset().mockResolvedValue(cancelledPhoto);
    launchLibrary.mockReset().mockResolvedValue(cancelledPhoto);
    createDirectory.mockReset();
    copyFile.mockReset().mockResolvedValue(undefined);
  });

  it('launches the camera without requesting a permission that is already granted', async () => {
    expect(await selectProductPhoto('camera')).toBeNull();

    expect(check).toHaveBeenCalledTimes(1);
    expect(request).not.toHaveBeenCalled();
    expect(launchCamera).toHaveBeenCalledTimes(1);
  });

  it('does not request storage access for camera capture on Android API 29', async () => {
    const platform = jest.replaceProperty(Platform, 'OS', 'android');
    const version = jest.spyOn(Platform, 'Version', 'get').mockReturnValue(29);
    const requestStorage = jest.spyOn(PermissionsAndroid, 'request')
      .mockResolvedValue(PermissionsAndroid.RESULTS.DENIED);
    try {
      expect(await selectProductPhoto('camera')).toBeNull();
      expect(requestStorage).not.toHaveBeenCalled();
      expect(launchCamera).toHaveBeenCalledTimes(1);
    } finally {
      requestStorage.mockRestore();
      version.mockRestore();
      platform.restore();
    }
  });

  it('waits for permission before launching the camera and storing the selected photo', async () => {
    let grant!: (result: ReturnType<typeof cameraPermission>) => void;
    check.mockResolvedValue(cameraPermission(false));
    request.mockReturnValue(new Promise(resolve => { grant = resolve; }));
    launchCamera.mockResolvedValue(pickedPhoto('file:///temporary/camera.jpg'));

    const selection = selectProductPhoto('camera');
    await Promise.resolve();

    expect(request).toHaveBeenCalledTimes(1);
    expect(launchCamera).not.toHaveBeenCalled();
    expect(copyFile).not.toHaveBeenCalled();
    grant(cameraPermission(true));
    const storedPath = await selection;

    expect(launchCamera).toHaveBeenCalledTimes(1);
    expect(copyFile).toHaveBeenCalledWith('file:///temporary/camera.jpg', expect.stringMatching(/^file:\/\/\/documents\/product-photos\//));
    expect(storedPath).toBe(storedPhotoPath(copyFile.mock.calls[0][1]));
  });

  it.each([
    [true, 'denied'],
    [false, 'blocked'],
  ] as const)('handles a denied request with canAskAgain=%s', async (canAskAgain, code) => {
    check.mockResolvedValue(cameraPermission(false));
    request.mockResolvedValue(cameraPermission(false, canAskAgain));

    await expect(selectProductPhoto('camera')).rejects.toMatchObject({code});

    expect(launchCamera).not.toHaveBeenCalled();
    expect(copyFile).not.toHaveBeenCalled();
  });

  it('requests camera access even if the initial check reports canAskAgain=false', async () => {
    check.mockResolvedValue(cameraPermission(false, false));

    await expect(selectProductPhoto('camera')).resolves.toBeNull();

    expect(request).toHaveBeenCalledTimes(1);
    expect(launchCamera).toHaveBeenCalledTimes(1);
  });

  it.each(['check', 'request'] as const)('reports a Polish error if the permission %s fails', async operation => {
    check.mockResolvedValue(cameraPermission(false));
    const failingOperation = operation === 'check' ? check : request;
    failingOperation.mockRejectedValueOnce(new Error('Native failure'));

    await expect(selectProductPhoto('camera')).rejects.toThrow('Nie udało się sprawdzić dostępu do aparatu. Spróbuj ponownie.');

    expect(launchCamera).not.toHaveBeenCalled();
    expect(copyFile).not.toHaveBeenCalled();
  });

  it('opens the gallery without checking or requesting camera permission', async () => {
    expect(await selectProductPhoto('library')).toBeNull();

    expect(check).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
    expect(launchLibrary).toHaveBeenCalledTimes(1);
    expect(copyFile).not.toHaveBeenCalled();
  });

  it('does not expose native technical error messages to the user', async () => {
    launchCamera.mockRejectedValue(new Error('Native camera failure'));

    await expect(selectProductPhoto('camera')).rejects.toThrow('Nie udało się dodać zdjęcia');
  });

  it('uses the extension of the exported photo when the original filename differs', async () => {
    launchLibrary.mockResolvedValue(pickedPhoto('file:///temporary/converted.jpg', {fileName: 'original.HEIC'}));

    await expect(selectProductPhoto('library')).resolves.toMatch(/^product-photos\/product-\d+-\d+\.jpg$/);
  });

  it.each([
    ['gif', 'image/gif'],
    ['bmp', 'image/bmp'],
    ['tiff', 'image/tiff'],
    ['tif', 'image/tiff'],
    ['avif', 'image/avif'],
  ] as const)('keeps the .%s extension of an exported library photo', async (extension, mimeType) => {
    launchLibrary.mockResolvedValue(pickedPhoto(`file:///tmp/photo.${extension}`, {mimeType}));

    await expect(selectProductPhoto('library')).resolves.toMatch(
      new RegExp(`^product-photos/product-\\d+-\\d+\\.${extension}$`),
    );
  });

  it.each([
    ['gif', 'image/gif'],
    ['avif', 'image/avif'],
  ] as const)('uses the %s MIME type when the URI has no image extension', async (extension, mimeType) => {
    launchLibrary.mockResolvedValue(pickedPhoto('file:///temporary/picked.tmp', {mimeType}));

    await expect(selectProductPhoto('library')).resolves.toMatch(
      new RegExp(`^product-photos/product-\\d+-\\d+\\.${extension}$`),
    );
  });

  it.each([
    ['the MIME type', {mimeType: 'image/png', fileName: 'original.jpg'}, 'png'],
    ['the original filename', {fileName: 'original.WEBP'}, 'webp'],
    ['jpg', {fileName: 'original.bin'}, 'jpg'],
  ] as const)('ignores a non-image URI suffix and falls back to %s', async (_, fields, extension) => {
    launchLibrary.mockResolvedValue(pickedPhoto('file:///temporary/picked.tmp', fields));

    await expect(selectProductPhoto('library')).resolves.toMatch(
      new RegExp(`^product-photos/product-\\d+-\\d+\\.${extension}$`),
    );
  });
});
