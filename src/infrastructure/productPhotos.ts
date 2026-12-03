import {Directory, File, Paths} from 'expo-file-system';
import {PermissionsAndroid, Platform, type PermissionStatus} from 'react-native';
import {
  launchCameraAsync,
  launchImageLibraryAsync,
  type ImagePickerAsset,
  type ImagePickerResult,
  type PermissionResponse,
} from 'expo-image-picker';
import {requestCameraAccess} from './cameraPermissions';
import {discardProductPhotoCopy, retainProductPhoto} from './productPhotoFiles';
import {productPhotoDirectory} from './productPhotoPaths';

export type ProductPhotoSource = 'camera' | 'library';

const photoPermissionMessages = {
  camera: {
    blocked: 'Dostęp do aparatu jest zablokowany. Włącz go w ustawieniach aplikacji.',
    denied: 'Brak zgody na użycie aparatu. Zezwól na dostęp, aby zrobić zdjęcie.',
  },
  storage: {
    blocked: 'Dostęp do pamięci urządzenia jest zablokowany. Włącz go w ustawieniach aplikacji, aby zrobić zdjęcie.',
    denied: 'Brak zgody na dostęp do pamięci urządzenia. Zezwól na dostęp, aby zrobić zdjęcie.',
  },
};

export class ProductPhotoPermissionError extends Error {
  constructor(readonly code: 'denied' | 'blocked', permission: keyof typeof photoPermissionMessages) {
    super(photoPermissionMessages[permission][code]);
    this.name = 'ProductPhotoPermissionError';
  }
}

async function ensureCameraPermission(): Promise<void> {
  let permission: PermissionResponse;
  try {
    permission = await requestCameraAccess();
  } catch {
    throw new Error('Nie udało się sprawdzić dostępu do aparatu. Spróbuj ponownie.');
  }
  if (!permission.granted) {
    throw new ProductPhotoPermissionError(permission.canAskAgain ? 'denied' : 'blocked', 'camera');
  }
}

async function ensureStoragePermission(): Promise<void> {
  const {PERMISSIONS, RESULTS} = PermissionsAndroid;
  let permission: PermissionStatus;
  try {
    permission = await PermissionsAndroid.request(PERMISSIONS.WRITE_EXTERNAL_STORAGE);
  } catch {
    throw new Error('Nie udało się sprawdzić dostępu do pamięci urządzenia. Spróbuj ponownie.');
  }
  if (permission !== RESULTS.GRANTED) {
    throw new ProductPhotoPermissionError(permission === RESULTS.NEVER_ASK_AGAIN ? 'blocked' : 'denied', 'storage');
  }
}

const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'gif', 'bmp', 'tiff', 'tif', 'avif']);
const EXTENSION_BY_MIME_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
  'image/tiff': 'tiff',
  'image/avif': 'avif',
};

function imageExtension(name: string | null | undefined, pattern: RegExp): string | undefined {
  const extension = name?.trim().match(pattern)?.[1]?.toLowerCase();
  return extension && IMAGE_EXTENSIONS.has(extension) ? extension : undefined;
}

// The URI names the exported file, so it wins over the original fileName; non-image suffixes such as .tmp are ignored.
function extensionFromPhotoAsset(asset: ImagePickerAsset): string {
  return imageExtension(asset.uri, /\.([a-z0-9]+)(?:[?#].*)?$/i)
    ?? (asset.mimeType ? EXTENSION_BY_MIME_TYPE[asset.mimeType.toLowerCase()] : undefined)
    ?? imageExtension(asset.fileName, /\.([a-z0-9]+)$/i)
    ?? 'jpg';
}

// Both adding and editing store a private copy rather than a temporary picker URI.
export async function selectProductPhoto(source: ProductPhotoSource): Promise<string | null> {
  if (source === 'camera') {
    await ensureCameraPermission();
    // Expo ImagePicker also requires storage permission for camera capture before Android 10.
    if (Platform.OS === 'android' && Platform.Version < 29) {
      await ensureStoragePermission();
    }
  }
  const launcher = source === 'camera' ? launchCameraAsync : launchImageLibraryAsync;
  let response: ImagePickerResult;
  try {
    response = await launcher({
      mediaTypes: ['images'], allowsMultipleSelection: false, quality: 0.82, base64: false,
    });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ERR_CAMERA_UNAVAILABLE') {
      throw new Error('Aparat jest niedostępny. Możesz wybrać zdjęcie z galerii.');
    }
    throw new Error('Nie udało się dodać zdjęcia');
  }
  if (response.canceled) {
    return null;
  }
  const asset = response.assets?.[0];
  const sourceUri = asset?.uri?.trim();
  if (!asset || !sourceUri) {
    throw new Error('Nie udało się odczytać wybranego zdjęcia');
  }
  const extension = extensionFromPhotoAsset(asset);
  const fileName = `product-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}.${extension}`;
  const relativePath = `${productPhotoDirectory}/${fileName}`;
  try {
    const directory = new Directory(Paths.document, productPhotoDirectory);
    directory.create({idempotent: true});
    await new File(sourceUri).copy(new File(directory, fileName));
  } catch {
    await discardProductPhotoCopy(relativePath);
    throw new Error('Nie udało się zapisać zdjęcia w pamięci aplikacji');
  }
  return relativePath;
}

// Owns only copies created in this form session, never a product's stored photo.
export class ProductPhotoDraft {
  private readonly copies = new Set<string>();
  private readonly releases = new Map<string, () => Promise<void>>();
  private readonly deleting = new Map<string, Promise<void>>();
  private current: string | null = null;
  private disposed = false;
  private saving = false;
  private savingPhoto: string | null = null;

  async select(source: ProductPhotoSource): Promise<string | null> {
    if (this.disposed || this.saving) {
      return null;
    }
    const uri = await selectProductPhoto(source);
    if (!uri) {
      return null;
    }
    this.copies.add(uri);
    this.releases.set(uri, retainProductPhoto(uri));
    if (this.disposed) {
      await this.remove(uri);
      return null;
    }
    const previous = this.current;
    this.current = uri;
    if (previous) {
      await this.remove(previous);
    }
    return this.disposed ? null : uri;
  }

  async clear(): Promise<void> {
    if (this.saving) {
      return;
    }
    const previous = this.current;
    this.current = null;
    if (previous) {
      await this.remove(previous);
    }
  }

  async save(persist: () => Promise<boolean>): Promise<boolean> {
    if (this.disposed || this.saving) {
      return false;
    }
    this.saving = true;
    const photo = this.current;
    this.savingPhoto = photo;
    let releaseSavingPhoto: (() => Promise<void>) | undefined;
    try {
      if (photo) {
        releaseSavingPhoto = retainProductPhoto(photo);
      }
      const saved = await persist();
      if (saved && photo) {
        this.copies.delete(photo);
        const release = this.releases.get(photo);
        this.releases.delete(photo);
        await release?.();
      }
      return saved;
    } finally {
      this.savingPhoto = null;
      this.saving = false;
      await releaseSavingPhoto?.();
      if (this.disposed) {
        await this.dispose();
      }
    }
  }

  async dispose(): Promise<void> {
    this.disposed = true;
    this.current = null;
    await Promise.all(Array.from(this.copies, uri => this.remove(uri)));
  }

  private async remove(uri: string): Promise<void> {
    if (!this.copies.has(uri) || uri === this.savingPhoto) {
      return;
    }
    const pending = this.deleting.get(uri);
    if (pending) {
      return pending;
    }
    const deletion = (async () => {
      const release = this.releases.get(uri);
      this.releases.delete(uri);
      await release?.();
      if (await discardProductPhotoCopy(uri)) {
        this.copies.delete(uri);
      }
    })().finally(() => { this.deleting.delete(uri); });
    this.deleting.set(uri, deletion);
    return deletion;
  }
}
