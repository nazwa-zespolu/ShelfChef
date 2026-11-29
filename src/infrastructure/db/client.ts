import {openDatabaseSync, SQLiteBindValue, SQLiteDatabase} from 'expo-sqlite';

// The only module that talks to the SQLite driver. Repositories use `db.execute`
// and keep the result shape they had with react-native-quick-sqlite.

const DATABASE_NAME = 'shelfchef.db';

export type QueryParam = SQLiteBindValue | undefined;

export type QueryResult = {
  rows: {
    _array: any[];
    length: number;
    item: (index: number) => any;
  };
};

let connection: SQLiteDatabase | null = null;

/**
 * Opens the database once. Safe to call again after a failure: the connection
 * is kept only after its PRAGMA succeeds, so a retry starts from scratch.
 */
export function openDatabase(): void {
  if (connection) {
    return;
  }
  const opened = openDatabaseSync(DATABASE_NAME);
  try {
    // Foreign keys stay off, as with react-native-quick-sqlite. Enabling them is a separate change.
    opened.execSync('PRAGMA foreign_keys = OFF');
  } catch (error) {
    try {
      opened.closeSync();
    } catch {
      // The original error matters more than a failed close.
    }
    throw error;
  }
  connection = opened;
}

const toBindValue = (value: QueryParam): SQLiteBindValue => {
  if (value === undefined) {
    return null;
  }
  if (typeof value === 'boolean') {
    return value ? 1 : 0;
  }
  return value;
};

export const db = {
  execute(sql: string, params: QueryParam[] = []): QueryResult {
    if (!connection) {
      throw new Error('Database is not open. Call setupDatabase() first.');
    }
    const rows = connection.getAllSync<any>(sql, params.map(toBindValue));
    return {
      rows: {_array: rows, length: rows.length, item: index => rows[index]},
    };
  },
};
