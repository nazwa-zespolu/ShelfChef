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
