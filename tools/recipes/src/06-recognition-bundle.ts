/**
 * Paczka danych do rozpoznawania produktów w aplikacji (sekcja 15 poradnika recipe-dataset.md).
 *
 *   npm run build:recognition   → src/assets/data/recognition.json
 *
 * Wymaga taksonomii w .cache/ (npm run fetch:taxonomy). Kształt opisuje RecognitionData
 * w src/domain/productRecognition.ts. Uruchom ponownie po każdej zmianie słownika.
 */
import { readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DATA_DIR, ROOT, ancestors, descendants, loadTaxonomy } from "./common.js";
import type { Ambiguous, Entry } from "./vocab-match.js";

const OUT = path.resolve(ROOT, "../../src/assets/data/recognition.json");
/** Składniki, które nie świadczą o przetworzeniu mięsa ani ryby (15.8). */
const PLAIN_INGREDIENT_ROOTS = ["en:meat", "en:fish", "en:crustacean", "en:mollusc", "en:poultry", "en:salt", "en:water"];

const read = <T>(file: string) => JSON.parse(readFileSync(path.join(DATA_DIR, file), "utf8")) as T;

const categories = loadTaxonomy("categories.json");
const ingredients = loadTaxonomy("ingredients.json");
const vocabulary = read<(Entry & { confirmOnScan: boolean })[]>("vocabulary.json");
const ambiguous = read<Ambiguous[]>("ambiguous-nodes.json");

const tags = Object.keys(categories).sort();
const index = new Map(tags.map((t, i) => [t, i]));

const plain = new Set<string>();
for (const root of PLAIN_INGREDIENT_ROOTS) {
  if (!ingredients[root]) throw new Error(`brak ${root} w ingredients.json`);
  for (const t of [root, ...ancestors(ingredients, root), ...descendants(ingredients, root)]) plain.add(t);
}

const data = {
  tags,
  // parents[i]: indeksy rodziców tags[i]
  parents: tags.map((t) => (categories[t]!.parents ?? []).flatMap((p) => index.get(p) ?? [])),
  entries: vocabulary.map((e) => ({
    id: e.id,
    namePl: e.namePl,
    forms: e.formsPl,
    offTags: e.offTags,
    ...(e.freeTags ? { freeTags: e.freeTags } : {}),
    ...(e.withinTags ? { withinTags: e.withinTags } : {}),
    excludeTags: e.excludeTags,
    excludeWords: e.excludeWords,
    ...(e.confirmOnScan ? { confirmOnScan: true } : {}),
  })),
  ambiguous: ambiguous.map((a) => ({ node: a.node, general: a.generalEntry, entries: a.entries })),
  plainIngredients: [...plain].sort(),
};
writeFileSync(OUT, `${JSON.stringify(data)}\n`);
console.log(`${data.entries.length} pozycji, ${tags.length} tagów, ${data.plainIngredients.length} składników prostych, ${Math.round(statSync(OUT).size / 1024)} KB → ${path.relative(process.cwd(), OUT)}`);
