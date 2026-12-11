import {db} from '../client';
import {Migration} from './types';

// Storage for product recognition (recipe_module/recipe-dataset.md, sections 9 and 15):
// - categories_tags: JSON array of OFF category tags; '[]' when none are known.
// - vocabulary_ids: JSON array of recognised vocabulary entries; NULL until recognised.
// - vocabulary_source: which recognition layer produced vocabulary_ids
//   (`user` / `ean-table` / `tags` / `name`); NULL until recognised.
export const migration002ProductRecognitionColumns: Migration = {
  version: 2,
  name: 'product_recognition_columns',
  up() {
    db.execute(
      "ALTER TABLE product_definitions ADD COLUMN categories_tags TEXT NOT NULL DEFAULT '[]'",
    );
    db.execute('ALTER TABLE product_definitions ADD COLUMN vocabulary_ids TEXT');
    db.execute('ALTER TABLE product_definitions ADD COLUMN vocabulary_source TEXT');
  },
};
