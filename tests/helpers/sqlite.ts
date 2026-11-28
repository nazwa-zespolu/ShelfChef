import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync, SQLInputValue} from 'node:sqlite';

// Only the native driver is replaced. Queries run against a real database file.
// `expo-sqlite` is mapped to ./expo-sqlite.ts, which forwards here (see jest.config.js).
const directory = mkdtempSync(join(tmpdir(), 'shelfchef-test-'));
const filename = join(directory, 'shelfchef.db');
const openDatabase = () => {
  const connection = new DatabaseSync(filename);
  // node:sqlite enables foreign keys by default. The app turns them off on every
  // connection it opens, so reopened test connections do the same.
  connection.exec('PRAGMA foreign_keys = OFF');
  return connection;
};
let connection = openDatabase();

export const sqlite = {
  exec(sql: string) {
    connection.exec(sql);
  },
  // Like expo-sqlite, values are bound as given: node:sqlite rejects booleans and
  // undefined, so tests fail if the app adapter stops converting them.
  execute(sql: string, params: SQLInputValue[] = []): any[] {
    return connection.prepare(sql).all(...params);
  },
  reset() {
    connection.close();
    rmSync(filename, {force: true});
    connection = openDatabase();
  },
  reopen() {
    connection.close();
    connection = openDatabase();
  },
  close() {
    connection.close();
    rmSync(directory, {recursive: true, force: true});
  },
};
