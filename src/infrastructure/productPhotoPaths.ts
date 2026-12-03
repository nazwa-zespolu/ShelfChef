import {Paths} from 'expo-file-system';

export const productPhotoDirectory = 'product-photos';

export function isManagedProductPhoto(path: string): boolean {
  return /^product-photos\/product-\d+-\d+\.[a-z0-9]+$/.test(path);
}

export function resolveProductPhotoUri(path: string): string {
  return isManagedProductPhoto(path) ? Paths.join(Paths.document, path) : path;
}
