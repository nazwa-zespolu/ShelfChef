// Kept apart from init.ts so screens can recognise it without loading the database code.
export class DatabaseVersionTooNewError extends Error {
  constructor(
    readonly databaseVersion: number,
    readonly latestKnownVersion: number,
  ) {
    super(
      `Database schema version ${databaseVersion} is newer than the latest version ` +
        `this app knows (${latestKnownVersion}). Update the app to open this data.`,
    );
    this.name = 'DatabaseVersionTooNewError';
  }
}
