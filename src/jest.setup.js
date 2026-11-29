/**
 * Tylko Jest (Node) — Metro NIE ładuje tego pliku na emulatorze / urządzeniu.
 * Zastępuje natywny moduł SQLite w testach, żeby nie wymagać Androida/iOS.
 */
/* eslint-env jest */
jest.mock('expo-sqlite', () => ({
  openDatabaseSync: jest.fn(() => ({
    execSync: jest.fn(),
    getAllSync: jest.fn(() => []),
    closeSync: jest.fn(),
  })),
}));

jest.mock('expo-file-system', () => require('./test-support/photoFileSystem'));
jest.mock('expo-file-system/legacy', () => ({
  getInfoAsync: jest.fn().mockResolvedValue({exists: true, isDirectory: false}),
  deleteAsync: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('expo-image-picker', () => ({
  getCameraPermissionsAsync: jest.fn(),
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
