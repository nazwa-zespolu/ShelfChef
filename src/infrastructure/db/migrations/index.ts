import {db} from '../client';
import {DatabaseVersionTooNewError} from '../errors';
import {runInTransaction} from '../transaction';
import {migration001InitialSchema} from './001_initial_schema';
import {migration002ProductRecognitionColumns} from './002_product_recognition_columns';
import {Migration} from './types';

export type {Migration};

// Append new migrations at the end; never edit or reorder a merged one (docs/db/schema.md).
export const migrations: readonly Migration[] = [
  migration001InitialSchema,
  migration002ProductRecognitionColumns,
];

export function getSchemaVersion(): number {
  const result = db.execute('PRAGMA user_version');
  return result.rows.length > 0 ? Number(result.rows.item(0).user_version) : 0;
}

function assertOrdered(list: readonly Migration[]) {
  list.forEach((migration, index) => {
    if (migration.version !== index + 1) {
      throw new Error(
        `Migration "${migration.name}" has version ${migration.version}, expected ${index + 1}.`,
      );
    }
  });
}

/**
 * Brings the open database to the latest known version. Each pending migration and
 * its `user_version` bump commit together; a failure rolls that migration back and
 * stops, leaving earlier migrations applied.
 */
export function runMigrations(list: readonly Migration[] = migrations): void {
  assertOrdered(list);
  const latest = list.length;
  const current = getSchemaVersion();
  // user_version is a signed integer; a negative value would make slice() count from the end.
  if (!Number.isInteger(current) || current < 0) {
    throw new Error(`Database schema version ${current} is invalid.`);
  }
  if (current > latest) {
    throw new DatabaseVersionTooNewError(current, latest);
  }
  for (const migration of list.slice(current)) {
    runInTransaction(() => {
      migration.up();
      // PRAGMA does not accept bound parameters; the version is a checked integer.
      db.execute(`PRAGMA user_version = ${migration.version}`);
    });
  }
}
