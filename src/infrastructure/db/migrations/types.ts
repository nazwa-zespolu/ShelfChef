export type Migration = {
  /** Value stored in `PRAGMA user_version` once the migration is applied. */
  version: number;
  name: string;
  /**
   * Runs inside the migration transaction; must not open its own. PRAGMA foreign_keys
   * has no effect here, so table rebuilds rely on the connection keeping them OFF.
   * `db.execute` runs only the first statement of a string: one call per statement.
   * Returns `undefined` so an async migration, whose awaited part would run after
   * COMMIT, is a type error.
   */
  up: () => undefined;
};
