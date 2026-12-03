import {getCameraPermissionsAsync, requestCameraPermissionsAsync} from 'expo-image-picker';

export async function requestCameraAccess() {
  const permission = await getCameraPermissionsAsync();
  // Android can report canAskAgain=false before a request in Ask every time mode.
  return permission.granted ? permission : requestCameraPermissionsAsync();
}
