import {normalizeProductName} from '../../domain/productNames';
import {db, openDatabase} from './client';
import {runMigrations} from './migrations';
import {runInTransaction} from './transaction';

export {db, runInTransaction};

/**
 * Opens the database, applies pending migrations and then fills in missing catalog
 * entries. Throws `DatabaseVersionTooNewError` when the data comes from a newer app.
 */
export const setupDatabase = () => {
  openDatabase();
  runMigrations();
  runInTransaction(backfillCatalogFromDefinitions);
};

// Idempotent data step, kept out of the migrations: it adds a `specific` catalog entry
// for every EAN definition that has none and never touches existing entries.
function backfillCatalogFromDefinitions() {
  const definitions = db.execute(`
    SELECT definition.ean, definition.name, definition.image_url
    FROM product_definitions definition
    WHERE NOT EXISTS (
      SELECT 1 FROM product_catalog catalog WHERE catalog.product_ean = definition.ean
    )
  `);
  for (let i = 0; i < definitions.rows.length; i++) {
    const definition = definitions.rows.item(i);
    db.execute(
      `INSERT OR IGNORE INTO product_catalog (
        id, name, normalized_name, kind, product_ean, image_url,
        parent_catalog_product_id, created_at, updated_at
      ) VALUES (?, ?, ?, 'specific', ?, ?, NULL, datetime('now'), datetime('now'))`,
      [
        `catalog-specific-${definition.ean}`,
        definition.name,
        normalizeProductName(definition.name),
        definition.ean,
        definition.image_url ?? null,
      ],
    );
  }
}
