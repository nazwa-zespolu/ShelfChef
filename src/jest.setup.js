/**
 * Tylko Jest (Node) — Metro NIE ładuje tego pliku na emulatorze / urządzeniu.
 * Zastępuje natywny moduł SQLite w testach, żeby nie wymagać Androida/iOS.
 */
/* eslint-env jest */
jest.mock('react-native-quick-sqlite', () => ({
  open: () => ({
    execute: jest.fn(() => ({rows: {length: 0, item: () => undefined}})),
  }),
}));

jest.mock('expo-file-system', () => require('./test-support/photoFileSystem'));
jest.mock('expo-file-system/legacy', () => ({
  getInfoAsync: jest.fn().mockResolvedValue({exists: true, isDirectory: false}),
  deleteAsync: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('react-native-image-picker', () => ({
  launchCamera: jest.fn(),
  launchImageLibrary: jest.fn(),
}));
