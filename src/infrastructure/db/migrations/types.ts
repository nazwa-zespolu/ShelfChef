export type Migration = {
  /** Value stored in `PRAGMA user_version` once the migration is applied. */
  version: number;
  name: string;
  /** Runs inside the migration transaction; must not open its own. */
  up: () => void;
};
