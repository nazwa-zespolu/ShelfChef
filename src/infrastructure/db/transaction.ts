import {db} from './client';

export function runInTransaction<T>(work: () => T): T {
  db.execute('BEGIN TRANSACTION');
  try {
    const result = work();
    db.execute('COMMIT');
    return result;
  } catch (e) {
    try {
      db.execute('ROLLBACK');
    } catch {
      // SQLite may have rolled back already (e.g. SQLITE_FULL); keep the original error.
    }
    throw e;
  }
}
