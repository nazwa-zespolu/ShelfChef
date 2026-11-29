// Kept out of init.ts so App can check `instanceof` even when tests replace init.ts
// with a mock, and so migrations/index.ts does not import init.ts (which imports it).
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
