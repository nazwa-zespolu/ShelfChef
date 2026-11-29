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

  it('reports a blocked camera without requesting permission again', async () => {
    check.mockResolvedValue(cameraPermission(false, false));

    await expect(selectProductPhoto('camera')).rejects.toMatchObject({
      code: 'blocked', message: 'Dostęp do aparatu jest zablokowany. Włącz go w ustawieniach aplikacji.',
    });

    expect(request).not.toHaveBeenCalled();
    expect(launchCamera).not.toHaveBeenCalled();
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
});
