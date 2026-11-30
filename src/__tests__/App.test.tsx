/**
 * @format
 */

import React from 'react';
import {Button, Text} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import App from '../App';
import HomeView from '../HomeView';
import BottomNav from '../components/BottomNav';
import ProductScannerView from '../ProductScannerView';
import {setupDatabase} from '../infrastructure/db/init';
import {DatabaseVersionTooNewError} from '../infrastructure/db/errors';

jest.mock('../infrastructure/db/init', () => ({setupDatabase: jest.fn()}));
jest.mock('../HomeView', () => jest.fn(() => null));
jest.mock('../ProductScannerView', () => jest.fn(() => null));
jest.mock('../ShoppingListView', () => jest.fn(() => null));
jest.mock('../components/BottomNav', () => jest.fn(() => null));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: require('react-native').View,
}));

let renderer: ReactTestRenderer.ReactTestRenderer;
let consoleError: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(setupDatabase).mockReset();
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(async () => {
  if (renderer) {
    await act(() => renderer.unmount());
  }
  consoleError.mockRestore();
});

test('initializes the database before mounting any database-dependent screens', async () => {
  jest.mocked(setupDatabase).mockImplementation(() => {
    expect(HomeView).not.toHaveBeenCalled();
    expect(BottomNav).not.toHaveBeenCalled();
  });

  await act(() => {
    renderer = ReactTestRenderer.create(<App />);
  });

  expect(setupDatabase).toHaveBeenCalledTimes(1);
  expect(HomeView).toHaveBeenCalled();
  expect(BottomNav).toHaveBeenCalled();
});

test('keeps screens unmounted on database failure and opens them after a successful retry', async () => {
  const failure = new Error('Database unavailable');
  jest.mocked(setupDatabase).mockImplementationOnce(() => { throw failure; });

  await act(() => {
    renderer = ReactTestRenderer.create(<App />);
  });

  expect(HomeView).not.toHaveBeenCalled();
  expect(BottomNav).not.toHaveBeenCalled();
  expect(consoleError).toHaveBeenCalledWith('[ShelfChef] setupDatabase failed', failure);
  expect(renderer.root.findAllByType(Text).some(
    text => text.props.children === 'Nie udało się otworzyć danych aplikacji.',
  )).toBe(true);

  await act(() => {
    renderer.root.findByType(Button).props.onPress();
  });

  expect(setupDatabase).toHaveBeenCalledTimes(2);
  expect(HomeView).toHaveBeenCalled();
  expect(BottomNav).toHaveBeenCalled();
  expect(renderer.root.findAllByType(Button)).toHaveLength(0);
});

test('asks to update the app when the database comes from a newer version', async () => {
  const failure = new DatabaseVersionTooNewError(3, 1);
  jest.mocked(setupDatabase).mockImplementation(() => { throw failure; });

  await act(() => {
    renderer = ReactTestRenderer.create(<App />);
  });

  expect(consoleError).toHaveBeenCalledWith('[ShelfChef] setupDatabase failed', failure);
  expect(renderer.root.findAllByType(Text).map(text => text.props.children)).toEqual([
    'Dane aplikacji zapisała nowsza wersja ShelfChef. Zaktualizuj aplikację, aby je otworzyć.',
  ]);
  // Retrying cannot help until the app is updated.
  expect(renderer.root.findAllByType(Button)).toHaveLength(0);
  expect(HomeView).not.toHaveBeenCalled();
});

test('refreshes pantry data after a catalog edit without triggering the product-added hint', async () => {
  await act(() => { renderer = ReactTestRenderer.create(<App />); });
  const home = jest.mocked(HomeView).mock.calls.at(-1)![0];
  await act(() => home.onInventoryCountChanged!(0));
  await act(() => jest.mocked(BottomNav).mock.calls.at(-1)![0].onTabChange('scan'));

  await act(() => jest.mocked(ProductScannerView).mock.calls.at(-1)![0].onCatalogProductUpdated!());
  await act(() => jest.mocked(BottomNav).mock.calls.at(-1)![0].onTabChange('pantry'));

  expect(jest.mocked(HomeView).mock.calls.at(-1)![0]).toMatchObject({
    refreshToken: 1, shouldPlaySwipeHint: false,
  });
});
