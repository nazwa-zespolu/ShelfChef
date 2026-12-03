import {useEffect, useRef, useState} from 'react';
import {AppState, Linking, Platform} from 'react-native';
import {getCameraPermissionsAsync} from 'expo-image-picker';
import {requestCameraAccess} from '../infrastructure/cameraPermissions';

type CameraPermission = 'checking' | 'required' | 'requesting' | 'granted' | 'blocked';

export function useScannerCameraPermission() {
  const [status, setStatus] = useState<CameraPermission>('checking');
  const [error, setError] = useState<string | null>(null);
  const revision = useRef(0);
  const requesting = useRef(false);
  const openedSettings = useRef(false);
  const openingSettings = useRef(false);

  useEffect(() => {
    const refreshPermission = async () => {
      if (requesting.current) {
        return;
      }
      const version = ++revision.current;
      try {
        const permission = await getCameraPermissionsAsync();
        if (version === revision.current) {
          const mayHaveChangedInSettings = openedSettings.current;
          openedSettings.current = false;
          setStatus(current => {
            if (permission.granted) {
              return 'granted';
            }
            if (permission.canAskAgain) {
              return 'required';
            }
            // On Android, a permission check can report canAskAgain=false in "Ask every time" mode.
            return Platform.OS === 'ios' || (current === 'blocked' && !mayHaveChangedInSettings)
              ? 'blocked'
              : 'required';
          });
          setError(null);
        }
      } catch {
        if (version === revision.current) {
          openedSettings.current = false;
          setStatus(current => current === 'checking' ? 'required' : current);
        }
      }
    };

    refreshPermission();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        refreshPermission();
      }
    });
    return () => {
      revision.current += 1;
      subscription.remove();
    };
  }, []);

  const requestPermission = async () => {
    if (requesting.current) {
      return;
    }
    requesting.current = true;
    const version = ++revision.current;
    setError(null);
    setStatus('requesting');
    try {
      const permission = await requestCameraAccess();
      if (version === revision.current) {
        if (permission.granted) {
          setStatus('granted');
        } else {
          setStatus(permission.canAskAgain ? 'required' : 'blocked');
        }
      }
    } catch {
      if (version === revision.current) {
        setStatus('required');
        setError('Nie udało się sprawdzić dostępu do aparatu. Spróbuj ponownie.');
      }
    } finally {
      requesting.current = false;
    }
  };

  const openSettings = async () => {
    // Only guards against double taps; the app may stay active (split-screen), so no AppState refresh may follow.
    if (openingSettings.current) {
      return;
    }
    openingSettings.current = true;
    openedSettings.current = true;
    const version = revision.current;
    setError(null);
    try {
      await Linking.openSettings();
    } catch {
      openedSettings.current = false;
      if (version === revision.current) {
        setError('Nie udało się otworzyć ustawień aplikacji. Spróbuj ponownie.');
      }
    } finally {
      openingSettings.current = false;
    }
  };

  return {status, error, requestPermission, openSettings};
}
