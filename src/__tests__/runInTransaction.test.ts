import {openDatabaseSync} from 'expo-sqlite';
import {openDatabase} from '../infrastructure/db/client';
import {runInTransaction} from '../infrastructure/db/init';

test('rethrows the original error when ROLLBACK also fails', () => {
  const diskFull = new Error('database or disk is full');
  const getAllSync = jest.fn((sql: string) => {
    if (sql === 'ROLLBACK') {
      throw new Error('cannot rollback - no transaction is active');
    }
    return [];
  });
  jest.mocked(openDatabaseSync).mockImplementationOnce(
    () => ({execSync: jest.fn(), getAllSync, closeSync: jest.fn()}) as any,
  );
  openDatabase();

  expect(() =>
    runInTransaction(() => {
      throw diskFull;
    }),
  ).toThrow(diskFull);
  expect(getAllSync).toHaveBeenCalledWith('ROLLBACK', []);
});
