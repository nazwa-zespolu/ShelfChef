/**
 * @format
 */

import React from 'react';
import {Button, Text} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {openDatabaseSync} from 'expo-sqlite';
import App from '../App';
import HomeView from '../HomeView';

// The real db/init and db/client run here; only the native driver is mocked (jest.setup.js).
jest.mock('../HomeView', () => jest.fn(() => null));
jest.mock('../ProductScannerView', () => jest.fn(() => null));
jest.mock('../ShoppingListView', () => jest.fn(() => null));
jest.mock('../components/BottomNav', () => jest.fn(() => null));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: require('react-native').View,
}));

const fakeDatabase = (execSync: jest.Mock = jest.fn()) => ({
  execSync,
  getAllSync: jest.fn(() => []),
  closeSync: jest.fn(),
});

let renderer: ReactTestRenderer.ReactTestRenderer | undefined;
let consoleError: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(async () => {
  await act(() => renderer?.unmount());
  renderer = undefined;
  consoleError.mockRestore();
});

const showsErrorScreen = () =>
  renderer!.root.findAllByType(Text).some(
    text => text.props.children === 'Nie udało się otworzyć danych aplikacji.',
  );

test('shows the error screen when opening the database fails and opens it on retry', async () => {
  const pragmaFails = fakeDatabase(jest.fn(() => { throw new Error('pragma failed'); }));
  const healthy = fakeDatabase();
  jest.mocked(openDatabaseSync)
    .mockImplementationOnce(() => { throw new Error('cannot open'); })
    .mockImplementationOnce(() => pragmaFails as any)
    .mockImplementationOnce(() => healthy as any);
  const retry = () => act(() => renderer!.root.findByType(Button).props.onPress());

  await act(() => { renderer = ReactTestRenderer.create(<App />); });

  expect(showsErrorScreen()).toBe(true);
  expect(HomeView).not.toHaveBeenCalled();

  // A connection whose PRAGMA failed is closed and not reused.
  await retry();
  expect(showsErrorScreen()).toBe(true);
  expect(pragmaFails.closeSync).toHaveBeenCalled();
  expect(pragmaFails.getAllSync).not.toHaveBeenCalled();

  await retry();

  expect(openDatabaseSync).toHaveBeenCalledTimes(3);
  expect(healthy.execSync).toHaveBeenCalledWith('PRAGMA foreign_keys = OFF');
  expect(HomeView).toHaveBeenCalled();
  expect(renderer!.root.findAllByType(Button)).toHaveLength(0);
});
