import path from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const CACHE_DIR = path.join(ROOT, ".cache");
export const DATA_DIR = path.join(ROOT, "data");
export const NOTES_DIR = path.join(ROOT, "notes");

/** Same value as DEFAULT_USER_AGENT in src/infrastructure/OpenFoodFactsClient.ts. */
export const OFF_USER_AGENT = "MDstudy/1.0 (kubakar2005@gmail.com)";

export interface TaxNode {
  name?: Record<string, string>;
  synonyms?: Record<string, string[]>;
  parents?: string[];
  children?: string[];
  vegan?: Record<string, string>;
  vegetarian?: Record<string, string>;
  wikidata?: Record<string, string>;
  [k: string]: unknown;
}
export type Taxonomy = Record<string, TaxNode>;

export function loadTaxonomy(file: "categories.json" | "ingredients.json"): Taxonomy {
  const p = path.join(CACHE_DIR, file);
  try {
    return JSON.parse(readFileSync(p, "utf8"));
  } catch (e) {
    throw new Error(`Missing ${p} — run \`npm run fetch:taxonomy\` first. (${(e as Error).message})`);
  }
}

/** All descendants (transitive children), excluding the node itself. */
export function descendants(tax: Taxonomy, id: string, memo = new Map<string, Set<string>>()): Set<string> {
  const cached = memo.get(id);
  if (cached) return cached;
  const out = new Set<string>();
  memo.set(id, out); // guard against cycles
  for (const c of tax[id]?.children ?? []) {
    if (!tax[c]) continue;
    out.add(c);
    for (const d of descendants(tax, c, memo)) out.add(d);
  }
  return out;
}

/** All ancestors (transitive parents), excluding the node itself. */
export function ancestors(tax: Taxonomy, id: string, memo = new Map<string, Set<string>>()): Set<string> {
  const cached = memo.get(id);
  if (cached) return cached;
  const out = new Set<string>();
  memo.set(id, out);
  for (const p of tax[id]?.parents ?? []) {
    if (!tax[p]) continue;
    out.add(p);
    for (const a of ancestors(tax, p, memo)) out.add(a);
  }
  return out;
}

/** Usuwa polskie znaki diakrytyczne (ą→a, ł→l …). */
export function stripDiacritics(s: string) {
  return s
    .replace(/ą/g, "a").replace(/ć/g, "c").replace(/ę/g, "e").replace(/ł/g, "l").replace(/ń/g, "n")
    .replace(/ó/g, "o").replace(/ś/g, "s").replace(/ź/g, "z").replace(/ż/g, "z");
}

/**
 * Normalizacja tagu spoza taksonomii do porównań: „en:Gochujang paste” → „gochujang-paste”, „ko:고추장” → „고추장”.
 * Działa też na tagach z taksonomii („en:parsley-root” → „parsley-root”).
 */
export function normalizeFreeTag(t: string) {
  // NFD + usunięcie znaków łączących zdejmuje akcenty (â, é, ó…); NFC składa z powrotem hangul.
  return stripDiacritics(t.replace(/^[a-z]{2}:/i, "").toLowerCase())
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .normalize("NFC")
    .replace(/[\s_'’.]+/g, "-")
    .replace(/[^\p{Ll}\p{Lo}0-9-]/gu, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}
