import {sqlite} from '../helpers/sqlite';

import {openDatabase} from '../../src/infrastructure/db/client';
import {DatabaseVersionTooNewError} from '../../src/infrastructure/db/errors';
import {db, runInTransaction, setupDatabase} from '../../src/infrastructure/db/init';
import {
  getSchemaVersion,
  Migration,
  migrations,
  runMigrations,
} from '../../src/infrastructure/db/migrations';
import {migration001InitialSchema} from '../../src/infrastructure/db/migrations/001_initial_schema';
import {migration002ProductRecognitionColumns} from '../../src/infrastructure/db/migrations/002_product_recognition_columns';
import {ProductRepository} from '../../src/infrastructure/ProductRepository';
import {ShoppingListRepository} from '../../src/infrastructure/ShoppingListRepository';

const EXPECTED_TABLES = [
  'app_settings',
  'inventory',
  'product_catalog',
  'product_definitions',
  'shopping_list_item_catalog_products',
  'shopping_list_items',
  'shopping_lists',
];

const EXPECTED_INDEXES = [
  'idx_inventory_catalog_product',
  'idx_product_catalog_ean',
  'idx_product_catalog_generic_name',
  'idx_shopping_item_catalog_products_catalog',
  'idx_shopping_list_items_list_order',
  'idx_shopping_list_items_list_status',
  'idx_shopping_lists_type_locked',
];

const schema = () =>
  sqlite.execute(
    "SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type, name",
  );
const names = (type: 'table' | 'index') =>
  schema().filter(row => row.type === type).map(row => row.name);
const count = (table: string) =>
  sqlite.execute(`SELECT COUNT(*) AS count FROM ${table}`)[0].count;

describe('database migrations', () => {
  beforeEach(() => {
    sqlite.reset();
    openDatabase();
  });

  afterAll(() => sqlite.close());

  it('lists migrations in order, starting at version 1', () => {
    expect(migrations.map(migration => migration.version)).toEqual(
      migrations.map((_, index) => index + 1),
    );
    expect(migrations[0]).toBe(migration001InitialSchema);
    expect(migrations[1]).toBe(migration002ProductRecognitionColumns);
  });

  it('brings an empty database to the latest version with all tables and indexes', () => {
    expect(getSchemaVersion()).toBe(0);

    runMigrations();

    expect(getSchemaVersion()).toBe(migrations.length);
    expect(names('table')).toEqual(EXPECTED_TABLES);
    expect(names('index')).toEqual(EXPECTED_INDEXES);
  });

  it('changes nothing when run again', () => {
    runMigrations();
    const before = schema();

    runMigrations();
    sqlite.reopen();
    setupDatabase();

    expect(schema()).toEqual(before);
    expect(getSchemaVersion()).toBe(migrations.length);
  });

  it('runs only the pending migrations', () => {
    const first = jest.fn();
    const second = jest.fn();
    runMigrations([{version: 1, name: 'first', up: first}]);

    runMigrations([
      {version: 1, name: 'first', up: first},
      {version: 2, name: 'second', up: second},
    ]);

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    expect(getSchemaVersion()).toBe(2);
  });

  it('leaves the schema and user_version untouched when a migration fails', () => {
    runMigrations();
    const before = schema();
    const failing: Migration = {
      version: migrations.length + 1,
      name: 'failing',
      up() {
        db.execute('CREATE TABLE half_done (id TEXT PRIMARY KEY)');
        db.execute('ALTER TABLE inventory ADD COLUMN half_done TEXT');
        throw new Error('test migration failure');
      },
    };
    const never = jest.fn();

    expect(() =>
      runMigrations([
        ...migrations,
        failing,
        {version: failing.version + 1, name: 'never', up: never},
      ]),
    ).toThrow('test migration failure');

    expect(schema()).toEqual(before);
    expect(getSchemaVersion()).toBe(migrations.length);
    expect(never).not.toHaveBeenCalled();
  });

  it('leaves an empty database at version 0 when the first migration fails', () => {
    expect(() =>
      runMigrations([
        {
          version: 1,
          name: 'failing',
          up() {
            db.execute('CREATE TABLE half_done (id TEXT PRIMARY KEY)');
            throw new Error('test migration failure');
          },
        },
      ]),
    ).toThrow('test migration failure');

    expect(schema()).toEqual([]);
    expect(getSchemaVersion()).toBe(0);
  });

  it('refuses a database written by a newer app version without changing it', () => {
    runMigrations();
    sqlite.exec(`PRAGMA user_version = ${migrations.length + 1}`);
    const before = schema();

    expect(() => setupDatabase()).toThrow(DatabaseVersionTooNewError);
    expect(() => setupDatabase()).toThrow(
      `Database schema version ${migrations.length + 1} is newer than the latest version this app knows (${migrations.length})`,
    );

    expect(schema()).toEqual(before);
    expect(getSchemaVersion()).toBe(migrations.length + 1);
  });

  it('refuses a negative schema version without running any migration', () => {
    sqlite.exec('PRAGMA user_version = -1');
    const up = jest.fn();

    expect(() =>
      runMigrations([
        {version: 1, name: 'first', up},
        {version: 2, name: 'second', up},
      ]),
    ).toThrow('Database schema version -1 is invalid.');

    expect(up).not.toHaveBeenCalled();
    expect(schema()).toEqual([]);
    expect(getSchemaVersion()).toBe(-1);
  });

  it('rejects a migration list with gaps or wrong order', () => {
    const up = jest.fn();

    expect(() =>
      runMigrations([
        {version: 1, name: 'first', up},
        {version: 3, name: 'third', up},
      ]),
    ).toThrow('Migration "third" has version 3, expected 2.');
    expect(up).not.toHaveBeenCalled();
    expect(getSchemaVersion()).toBe(0);
  });

  it('stamps a database created before migrations as version 1 and keeps its records and links', async () => {
    // The schema a fresh install ends with; the stamped database must reach the same one.
    runMigrations();
    const latestSchema = schema();
    sqlite.reset();
    openDatabase();
    // A database from before migrations: the version 1 tables exist, user_version is 0.
    // Migration 001 was checked once to create the same sqlite_master entries as the
    // removed createSchema code, and merged migrations are never edited.
    runInTransaction(migration001InitialSchema.up);
    expect(getSchemaVersion()).toBe(0);
    const now = '2026-11-20T10:00:00.000Z';
    sqlite.execute(
      "INSERT INTO product_definitions (ean, name, brand) VALUES ('5901234123457', 'Mleko 2%', 'Łaciate')",
    );
    sqlite.execute(
      `INSERT INTO product_catalog (id, name, normalized_name, kind, product_ean, created_at, updated_at)
       VALUES ('catalog-specific-5901234123457', 'Mleko 2%', 'mleko 2%', 'specific', '5901234123457', ?, ?)`,
      [now, now],
    );
    // A definition whose catalog entry was never created; the backfill adds it once.
    sqlite.execute("INSERT INTO product_definitions (ean, name) VALUES ('4000000000001', 'Masło')");
    sqlite.execute(
      `INSERT INTO inventory (id, catalog_product_id, product_ean, custom_name, expiry_date, created_at)
       VALUES ('item-1', 'catalog-specific-5901234123457', '5901234123457', 'Mleko 2%', '2030-01-01', ?)`,
      [now],
    );
    sqlite.execute(
      `INSERT INTO shopping_lists (id, name, type, created_at, updated_at)
       VALUES ('list-1', 'Zakupy', 'manual', ?, ?)`,
      [now, now],
    );
    sqlite.execute(
      `INSERT INTO shopping_list_items (id, list_id, catalog_product_id, label, status, source, created_at, updated_at)
       VALUES ('shopping-1', 'list-1', 'catalog-specific-5901234123457', 'Mleko 2%', 'planned', 'manual', ?, ?)`,
      [now, now],
    );
    sqlite.execute(
      `INSERT INTO shopping_list_items (id, list_id, label, status, source, created_at, updated_at)
       VALUES ('shopping-2', 'list-1', 'mleko', 'planned', 'manual', ?, ?)`,
      [now, now],
    );
    sqlite.execute(
      `INSERT INTO shopping_list_item_catalog_products (item_id, catalog_product_id, created_at)
       VALUES ('shopping-2', 'catalog-specific-5901234123457', ?)`,
      [now],
    );
    const productRepository = new ProductRepository();
    const shoppingListRepository = new ShoppingListRepository();

    setupDatabase();
    const inventoryAfterFirstStart = await productRepository.getFullInventory();
    const itemsAfterFirstStart = await shoppingListRepository.getItems('list-1');
    const catalogAfterFirstStart = sqlite.execute('SELECT * FROM product_catalog ORDER BY id');
    sqlite.reopen();
    setupDatabase();

    expect(getSchemaVersion()).toBe(migrations.length);
    expect(schema()).toEqual(latestSchema);
    expect(count('inventory')).toBe(1);
    expect(count('shopping_list_items')).toBe(2);
    expect(count('shopping_list_item_catalog_products')).toBe(1);
    expect(sqlite.execute('SELECT * FROM product_catalog ORDER BY id')).toEqual(catalogAfterFirstStart);
    expect(catalogAfterFirstStart.map(row => row.id)).toEqual([
      'catalog-specific-4000000000001',
      'catalog-specific-5901234123457',
    ]);
    expect(catalogAfterFirstStart[1]).toMatchObject({created_at: now, updated_at: now});
    expect(await productRepository.getFullInventory()).toEqual(inventoryAfterFirstStart);
    expect(inventoryAfterFirstStart).toEqual([
      expect.objectContaining({
        id: 'item-1',
        catalogProductId: 'catalog-specific-5901234123457',
        ean: '5901234123457',
      }),
    ]);
    expect(await shoppingListRepository.getItems('list-1')).toEqual(itemsAfterFirstStart);
    expect(sqlite.execute('SELECT catalog_product_id FROM shopping_list_items WHERE id = ?', ['shopping-1']))
      .toEqual([{catalog_product_id: 'catalog-specific-5901234123457'}]);
    expect(sqlite.execute('SELECT * FROM shopping_list_item_catalog_products'))
      .toEqual([expect.objectContaining({item_id: 'shopping-2', catalog_product_id: 'catalog-specific-5901234123457'})]);
  });

  it('adds recognition columns to product definitions from version 1 and keeps their data', () => {
    runMigrations([migration001InitialSchema]);
    sqlite.execute(
      `INSERT INTO product_definitions (ean, name, brand, image_url, category, normalized_name, is_vegan)
       VALUES ('5901234123457', 'Mleko 2%', 'Łaciate', 'file:///mleko.jpg', 'Nabiał', 'mleko 2%', 0)`,
    );

    runMigrations();

    expect(getSchemaVersion()).toBe(2);
    const columns = sqlite.execute('PRAGMA table_info(product_definitions)');
    expect(columns.filter(column => column.cid >= 10).map(({name, type, notnull, dflt_value}) => ({name, type, notnull, dflt_value})))
      .toEqual([
        {name: 'categories_tags', type: 'TEXT', notnull: 1, dflt_value: "'[]'"},
        {name: 'vocabulary_ids', type: 'TEXT', notnull: 0, dflt_value: null},
        {name: 'vocabulary_source', type: 'TEXT', notnull: 0, dflt_value: null},
      ]);
    expect(sqlite.execute('SELECT * FROM product_definitions')).toEqual([
      {
        ean: '5901234123457',
        name: 'Mleko 2%',
        brand: 'Łaciate',
        image_url: 'file:///mleko.jpg',
        category: 'Nabiał',
        normalized_name: 'mleko 2%',
        is_vegetarian: null,
        is_vegan: 0,
        is_gluten_free: null,
        is_lactose_free: null,
        categories_tags: '[]',
        vocabulary_ids: null,
        vocabulary_source: null,
      },
    ]);
  });
});
