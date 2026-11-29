import type {ImagePickerAsset, ImagePickerCanceledResult, ImagePickerSuccessResult, PermissionResponse} from 'expo-image-picker';

export const cancelledPhoto: ImagePickerCanceledResult = {canceled: true, assets: null};

export function pickedPhoto(uri: string, fields: Partial<ImagePickerAsset> = {}): ImagePickerSuccessResult {
  return {canceled: false, assets: [{uri, width: 800, height: 600, ...fields}]};
}

export function cameraPermission(granted: boolean, canAskAgain = true): PermissionResponse {
  return {granted, canAskAgain, expires: 'never', status: (granted ? 'granted' : 'denied') as PermissionResponse['status']};
}
