/**
 * Keeps only tags present in the OFF taxonomy. The `en:` prefix alone does not
 * mean a taxonomy tag (`en:Dagligvarer`, `en:Groceries`), so membership is checked
 * against the allowed identifiers shipped with the data bundle. Order of first
 * occurrence is kept and duplicates are dropped.
 */
export function filterTaxonomyTags(
  tags: readonly string[],
  allowedTags: ReadonlySet<string>,
): string[] {
  const kept = new Set<string>();
  for (const tag of tags) {
    if (allowedTags.has(tag)) {
      kept.add(tag);
    }
  }
  return [...kept];
}
