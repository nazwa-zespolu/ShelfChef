import {SQLInputValue} from 'node:sqlite';
import {sqlite} from './sqlite';

// Stand-in for the parts of expo-sqlite used by src/infrastructure/db/client.ts.
export function openDatabaseSync(_name: string) {
  return {
    execSync: (sql: string) => sqlite.exec(sql),
    getAllSync: (sql: string, params: SQLInputValue[] = []) =>
      sqlite.execute(sql, params),
    // The helper owns the connection; tests close it with sqlite.close().
    closeSync: () => {},
  };
}
