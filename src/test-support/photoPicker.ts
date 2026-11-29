import type {Asset, ImagePickerResponse} from 'react-native-image-picker';

export const cancelledPhoto: ImagePickerResponse = {didCancel: true};

export function pickedPhoto(uri: string, fields: Partial<Asset> = {}): ImagePickerResponse {
  return {assets: [{uri, width: 800, height: 600, ...fields}]};
}
