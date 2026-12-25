/**
 * Słownik składników (sekcja 4 poradnika recipe-dataset.md).
 *
 *   tsx src/02-vocabulary.ts candidates   → .cache/candidates/<gałąź>.jsonl
 *   tsx src/02-vocabulary.ts status       → które gałęzie mają już decyzje w drafcie
 *   tsx src/02-vocabulary.ts validate     → reguły z sekcji 4, data/ambiguous-nodes.json,
 *                                           przy braku błędów data/vocabulary.json
 *   tsx src/02-vocabulary.ts coverage     → notes/vocabulary-coverage.md (dodatek 17.1, bez sieci)
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import {
  CACHE_DIR,
  DATA_DIR,
  NOTES_DIR,
  ancestors,
  descendants,
  loadTaxonomy,
  normalizeFreeTag,
  stripDiacritics,
  type Taxonomy,
} from "./common.js";
import { Matcher, type Outcome } from "./vocab-match.js";

const DRAFT = path.join(DATA_DIR, "vocabulary.draft.jsonl");
const ROOT_SRC = path.join(DATA_DIR, "..", "src");
const FINAL = path.join(DATA_DIR, "vocabulary.json");
const AMBIGUOUS = path.join(DATA_DIR, "ambiguous-nodes.json");
const CANDIDATES_DIR = path.join(CACHE_DIR, "candidates");

// ---------------------------------------------------------------------------
// Gałęzie kandydatów. Kolejność ma znaczenie: węzeł z wieloma rodzicami trafia
// do pierwszej gałęzi, pod którą leży.
// ---------------------------------------------------------------------------
export const BRANCHES: { name: string; roots: string[] }[] = [
  { name: "meat", roots: ["en:meats-and-their-products", "en:meats"] },
  { name: "fish", roots: ["en:seafood", "en:fishes-and-their-products"] },
  { name: "eggs", roots: ["en:eggs-and-their-products", "en:eggs"] },
  { name: "dairy", roots: ["en:dairies", "en:fromages-blancs-petit-suisses-and-skyr", "en:cheeses"] },
  { name: "plant-alternatives", roots: ["en:dairy-substitutes", "en:meat-alternatives", "en:plant-based-milk-alternatives"] },
  { name: "fats", roots: ["en:fats", "en:vegetable-fats"] },
  { name: "legumes", roots: ["en:legumes-and-their-products"] },
  { name: "vegetables", roots: ["en:vegetables-based-foods", "en:potatoes-and-their-products", "en:pumpkin-and-squash-plant-products", "en:sweet-potatoes-and-their-products", "en:seaweeds-and-their-products", "en:sprouts", "en:olive-tree-products", "en:pickles", "en:plant-based-pickles"] },
  { name: "fruits", roots: ["en:fruit-based-foods-and-beverages", "en:fruits-based-foods", "en:fruit-based-foods"] },
  { name: "nuts-seeds", roots: ["en:nuts-and-their-products", "en:seeds", "en:sunflower-seeds-and-their-products"] },
  { name: "cereals-pasta", roots: ["en:cereals-and-potatoes", "en:pastas-and-dumplings", "en:pastas", "en:flours", "en:flakes", "en:starches", "en:bran", "en:puffed-grains"] },
  { name: "herbs-spices", roots: ["en:herbs-and-spices", "en:spices", "en:culinary-plants", "en:salts", "en:mixtures-of-herbs-and-spices"] },
  { name: "sauces-condiments", roots: ["en:condiments", "en:sauces", "en:vinegars", "en:spreads", "en:plant-based-spreads"] },
  { name: "sweet-baking", roots: ["en:sweeteners", "en:bee-products", "en:syrups", "en:cocoa-and-its-products", "en:food-additives", "en:cooking-helpers"] },
  { name: "other", roots: ["en:plant-based-foods", "en:broths", "en:canned-foods", "en:frozen-foods", "en:dried-products", "en:fermented-foods", "en:coffees"] },
];

/** Poddrzewa w całości odrzucane jako nie-składniki. */
const HARD_EXCLUDE_ROOTS = [
  "en:meals", "en:desserts", "en:dairy-desserts", "en:confectioneries", "en:sweet-snacks", "en:biscuits-and-crackers",
  "en:biscuits-and-cakes", "en:cakes", "en:pastries", "en:viennoiseries", "en:breakfast-cereals", "en:sandwiches",
  "en:pizzas-pies-and-quiches", "en:pizzas", "en:pies", "en:sweet-pies", "en:baby-foods", "en:dietary-supplements",
  "en:alcoholic-beverages", "en:wines", "en:beers", "en:spirits", "en:liqueurs", "en:ciders", "en:sodas",
  "en:carbonated-drinks", "en:soft-drinks", "en:energy-drinks", "en:juices-and-nectars", "en:fruit-juices",
  "en:nectars", "en:teas", "en:tea-bags", "en:herbal-teas", "en:iced-teas", "en:dairy-drinks", "en:sweetened-beverages",
  "en:salty-snacks", "en:appetizers", "en:crisps", "en:chips-and-fries-snacks", "en:chocolates", "en:candies",
  "en:ice-creams-and-sorbets", "en:frozen-desserts", "en:variety-packs", "en:festive-foods", "en:terrines",
  "en:pates", "en:soups", "en:salads", "en:prepared-salads", "en:verrines", "en:skewers", "en:food-decorations",
  "en:meal-kits", "en:incorrect-product-type", "en:specific-products", "en:potted-plants", "en:bars",
  "en:cereal-bars", "en:breakfast-biscuits", "en:pet-food", "en:non-food-products", "en:dessert-sauces",
  "en:crepes-and-pancakes", "en:waffles", "en:puffed-cereal-cakes", "en:dried-fruit-and-seed-mixes",
  "en:nut-confectioneries", "en:caviar-substitutes",
].filter(Boolean);

/**
 * Węzły, które filtr odrzuca niesłusznie (leżą pod deserami/napojami albo mają tylko nazwę
 * chronioną bez polskiej), a są składnikami kuchni domowej. Omijają filtry wraz z poddrzewem.
 */
const RESCUE_ROOTS = [
  "en:yogurts", "en:plain-yogurts", "en:greek-style-yogurts", "en:kefir", "en:grana-padano", "en:halloumi",
  "en:camemberts", "en:bries", "en:gorgonzolas", "en:emmentaler", "en:cheddar-cheese", "en:coconut-milks",
  "en:plant-based-milk-alternatives", "en:lemon-juice", "en:dark-chocolates", "en:cooking-chocolates",
  "en:wines-for-cooking", "en:jams", "en:fruit-preserves", "en:breadcrumbs", "en:breads",
];

const GEO_ADJECTIVES = [
  "andorran", "austrian", "belgian", "british", "bulgarian", "chinese", "croatian", "cypriot", "czech", "danish",
  "dutch", "english", "finnish", "french", "german", "greek", "hungarian", "irish", "italian", "japanese", "korean",
  "lithuanian", "norwegian", "polish", "portuguese", "romanian", "scottish", "slovenian", "spanish", "swedish",
  "swiss", "turkish", "welsh", "american", "brazilian", "armenian", "canadian", "mexican", "thai", "indian",
];

/** Wzorce identyfikatorów: geografia, marketing, sposób przygotowania, zbyt ogólne. Zwraca powód odrzucenia. */
function rejectReason(id: string, node: Taxonomy[string]): string | null {
  const slug = id.slice(3);
  if (/-and-(their|its)-products$/.test(slug)) return "general-products-node";
  if (/(^|-)from-/.test(slug)) return "geo";
  if (GEO_ADJECTIVES.some((g) => slug.startsWith(g + "-") || slug.includes("-" + g + "-"))) return "geo";
  if (node.origins && !node.name?.pl) return "geo-origin"; // chronione nazwy pochodzenia bez polskiej nazwy
  if (node.protected_name_type && !node.name?.pl) return "geo-protected";
  if (/(^|-)(organic|fair-trade|bio|premium|light|lights|low|reduced|reduced-fat|without|sugar-free|no-added|added|extra|superior|traditional|artisanal|homemade|gourmet|high|enriched|fortified|flavoured|flavored|for-babies|for-children|kids|diet|slimming|instant|ready-to|xxl)(-|$)/.test(slug))
    return "marketing";
  if (/(^|-)(raw|boiled|steamed|cooked|fried|roasted|grilled|baked|braised|stewed|microwaved|drained|reheated|sauteed|stuffed|in-sauce|with)(-|$)/.test(slug))
    return "preparation-state";
  if (/\d/.test(slug)) return "numeric-variant";
  if (/(^|-)(variety-packs?|assortments?|mixes-for|gift|boxes|kits?)(-|$)/.test(slug)) return "packaging";
  return null;
}

interface Candidate {
  id: string;
  en: string | null;
  pl: string | null;
  descendants: number;
  parents: string[];
}

function cmdCandidates() {
  const tax = loadTaxonomy("categories.json");
  const memoA = new Map<string, Set<string>>();
  const memoD = new Map<string, Set<string>>();
  const hard = new Set(HARD_EXCLUDE_ROOTS.filter((r) => tax[r]));
  const missingRoots = BRANCHES.flatMap((b) => b.roots).filter((r) => !tax[r]);
  if (missingRoots.length) console.warn("branch roots not in taxonomy (ignored):", missingRoots.join(", "));

  const byBranch = new Map<string, Candidate[]>();
  const rejected = new Map<string, number>();
  const bump = (k: string) => rejected.set(k, (rejected.get(k) ?? 0) + 1);

  for (const [id, node] of Object.entries(tax)) {
    if (!id.startsWith("en:")) continue;
    const up = new Set([id, ...ancestors(tax, id, memoA)]);
    const rescued = RESCUE_ROOTS.some((r) => up.has(r));
    if (!rescued && [...up].some((a) => hard.has(a))) {
      bump("hard-excluded-subtree");
      continue;
    }
    const reason = rescued && RESCUE_ROOTS.includes(id) ? null : rejectReason(id, node);
    if (reason) {
      bump(reason);
      continue;
    }
    const branch = BRANCHES.find((b) => b.roots.some((r) => up.has(r))) ?? (rescued ? BRANCHES.at(-1) : undefined);
    if (!branch) {
      bump("no-branch");
      continue;
    }
    const list = byBranch.get(branch.name) ?? [];
    list.push({
      id,
      en: node.name?.en ?? null,
      pl: node.name?.pl ?? null,
      descendants: descendants(tax, id, memoD).size,
      parents: (node.parents ?? []).filter((p) => tax[p]),
    });
    byBranch.set(branch.name, list);
  }

  mkdirSync(CANDIDATES_DIR, { recursive: true });
  for (const f of readdirSync(CANDIDATES_DIR)) if (f.endsWith(".jsonl")) writeFileSync(path.join(CANDIDATES_DIR, f), "");
  let total = 0;
  for (const b of BRANCHES) {
    const list = (byBranch.get(b.name) ?? []).sort((x, y) => x.id.localeCompare(y.id));
    total += list.length;
    writeFileSync(path.join(CANDIDATES_DIR, `${b.name}.jsonl`), list.map((c) => JSON.stringify(c)).join("\n") + "\n");
    console.log(`${b.name.padEnd(20)} ${String(list.length).padStart(5)}`);
  }
  console.log(`total candidates ${total}`);
  console.log("rejected:", Object.fromEntries([...rejected].sort((a, b) => b[1] - a[1])));
}

// ---------------------------------------------------------------------------
// Schemat pozycji (sekcja 4) + pola pomocnicze potoku.
// ---------------------------------------------------------------------------
export const GROUPS = [
  "mięso", "ryby", "wędliny i przetwory", "jaja", "nabiał", "zamienniki roślinne", "tłuszcze", "strączkowe", "warzywa", "grzyby", "owoce",
  "orzechy i nasiona", "zboża", "makarony", "pieczywo", "przyprawy", "zioła", "sosy i dodatki", "słodkie i do pieczenia",
  "inne",
] as const;
/** Grupy, dla których walidator wymaga wykluczeń gałęzi przetworów. */
const PROCESSED_CHECK_GROUPS = new Set(["mięso", "ryby", "warzywa", "owoce", "grzyby"]);

const tag = z.string().regex(/^[a-z]{2}:[a-z0-9-]+$/, "tag w postaci en:slug");
/** Tag wolny: znormalizowany slug bez prefiksu języka (patrz normalizeFreeTag), dowolny alfabet. */
const freeTag = z.string().regex(/^[\p{Ll}\p{Lo}0-9]+(-[\p{Ll}\p{Lo}0-9]+)*$/u, "wolny tag: slug bez prefiksu języka");
/** true/false albo "maybe": zależy od konkretnego produktu (np. podpuszczka w serze). */
const tri = z.union([z.boolean(), z.literal("maybe")]);
const Diet = z.object({ vegetarian: tri, vegan: tri, glutenFree: tri, lactoseFree: tri });
export const VocabEntry = z
  .object({
    id: tag,
    namePl: z.string().min(1),
    synonymsPl: z.array(z.string().min(1)),
    formsPl: z.array(z.string().min(1)).min(1),
    /** Pusta tylko dla pozycji bez węzła w taksonomii (id z prefiksem pl:) — wtedy wymagane withinTags. */
    offTags: z.array(tag),
    /**
     * Tagi spoza taksonomii, które OFF zapisuje produktom (wpisane ręcznie, np. „ko:고추장”, „en:Gochujang”).
     * Porównywane po normalizacji: bez prefiksu języka, małe litery, bez polskich znaków, spacje → „-”.
     */
    freeTags: z.array(freeTag).optional(),
    /** Węzły taksonomii, pod którymi pozycja leży, choć nie ma własnego (gochujang ⊂ en:hot-sauces). */
    withinTags: z.array(tag).optional(),
    excludeTags: z.array(tag),
    excludeWords: z.array(z.string().min(1)),
    offIngredient: tag.optional(),
    group: z.enum(GROUPS),
    staple: z.boolean(),
    perishable: z.boolean(),
    confirmOnScan: z.boolean(),
    diet: Diet,
    /** Świadoma decyzja: ta pozycja jest ogólniejsza niż wymienione (np. ser → mozzarella). */
    broaderThan: z.array(tag).optional(),
    /** Gałąź kandydatów, z której pochodzi decyzja (wznawianie pracy). Nie trafia do vocabulary.json. */
    branch: z.string(),
  })
  .strict();
export type VocabEntry = z.infer<typeof VocabEntry>;

function readDraft(): VocabEntry[] {
  if (!existsSync(DRAFT)) return [];
  const out: VocabEntry[] = [];
  readFileSync(DRAFT, "utf8")
    .split("\n")
    .forEach((line, i) => {
      if (!line.trim()) return;
      let raw: unknown;
      try {
        raw = JSON.parse(line);
      } catch (e) {
        throw new Error(`${DRAFT}:${i + 1}: invalid JSON (${(e as Error).message})`);
      }
      const parsed = VocabEntry.safeParse(raw);
      if (!parsed.success) {
        throw new Error(`${DRAFT}:${i + 1}: ${parsed.error.issues.map((x) => `${x.path.join(".")}: ${x.message}`).join("; ")}`);
      }
      out.push(parsed.data);
    });
  return out;
}

function cmdStatus() {
  const entries = readDraft();
  const done = new Map<string, number>();
  for (const e of entries) done.set(e.branch, (done.get(e.branch) ?? 0) + 1);
  for (const b of BRANCHES) console.log(`${b.name.padEnd(20)} ${done.has(b.name) ? `done (${done.get(b.name)})` : "TODO"}`);
  console.log(`entries: ${entries.length}`);
}

// ---------------------------------------------------------------------------
// Walidator
// ---------------------------------------------------------------------------

/** Gałęzie przetworów: produkty pod nimi nie spełniają pozycji „surowych” (sekcja 3, wnioski 2 i 4). */
const PROCESSED_ROOTS = [
  "en:prepared-meats", "en:meat-preparations", "en:sausages", "en:hams", "en:smoked-meats", "en:cooked-meats",
  "en:marinated-meats", "en:meats-in-sauce", "en:breaded-products", "en:smoked-fishes", "en:canned-fishes",
  "en:canned-seafood", "en:salted-fishes", "en:marinated-fishes", "en:fish-preparations", "en:surimi", "en:canned-foods",
  "en:canned-vegetables", "en:canned-fruits", "en:meals", "en:tomatoes-and-their-products", "en:tomato-sauces",
  "en:sauces", "en:pickles", "en:plant-based-pickles", "en:dried-vegetables", "en:dried-fruits", "en:candied-fruits",
  "en:compotes", "en:jams", "en:fruit-preserves", "en:juices-and-nectars", "en:soups", "en:purees",
  "en:vegetable-purees", "en:fruit-purees", "en:frozen-potato-fries", "en:fries", "en:chips-and-fries", "en:crisps",
  "en:fried-onions", "en:prepared-vegetables", "en:vegetable-preserves", "en:dried-products",
];

interface Report {
  errors: string[];
  warnings: string[];
  info: string[];
}

function validate(entries: VocabEntry[], tax: Taxonomy, ing: Taxonomy): Report {
  const r: Report = { errors: [], warnings: [], info: [] };
  const memoA = new Map<string, Set<string>>();
  const memoD = new Map<string, Set<string>>();
  const anc = (id: string) => ancestors(tax, id, memoA);
  const desc = (id: string) => descendants(tax, id, memoD);
  const processed = PROCESSED_ROOTS.filter((p) => tax[p]);

  // 1. Unikalne id.
  const ids = new Map<string, number>();
  for (const e of entries) ids.set(e.id, (ids.get(e.id) ?? 0) + 1);
  for (const [id, n] of ids) if (n > 1) r.errors.push(`duplicate id ${id} (${n}x)`);

  for (const e of entries) {
    // 2. Tagi istnieją w taksonomii.
    for (const t of e.offTags) if (!tax[t]) r.errors.push(`${e.id}: offTag ${t} not in categories.json`);
    for (const t of e.excludeTags) if (!tax[t]) r.errors.push(`${e.id}: excludeTag ${t} not in categories.json`);
    if (!e.offTags.length) {
      if (!e.id.startsWith("pl:")) r.errors.push(`${e.id}: empty offTags allowed only for entries without a taxonomy node (pl: id)`);
      else if (!e.withinTags?.length) r.errors.push(`${e.id}: entry without offTags needs withinTags (where it sits in the taxonomy)`);
      else if (!e.freeTags?.length) r.warnings.push(`${e.id}: no offTags and no freeTags — recognised by name only`);
    } else if (!e.offTags.includes(e.id)) r.errors.push(`${e.id}: id must be one of offTags`);
    if (!e.offTags.length && tax[e.id]) r.errors.push(`${e.id}: is a taxonomy node — put it in offTags`);
    for (const t of e.withinTags ?? []) {
      if (!tax[t]) r.errors.push(`${e.id}: withinTag ${t} not in categories.json`);
      if (e.excludeTags.includes(t)) r.errors.push(`${e.id}: withinTag ${t} is also excluded`);
    }
    for (const f of e.freeTags ?? []) {
      if (normalizeFreeTag(f) !== f) r.errors.push(`${e.id}: freeTag "${f}" is not normalized (expected "${normalizeFreeTag(f)}")`);
      const hit = Object.keys(tax).find((t) => normalizeFreeTag(t) === f);
      if (hit) r.errors.push(`${e.id}: freeTag "${f}" is a taxonomy node ${hit} — use offTags`);
    }
    if (e.offIngredient && !ing[e.offIngredient]) r.errors.push(`${e.id}: offIngredient ${e.offIngredient} not in ingredients.json`);
    // Zakazane offTags (sekcja 3, wniosek 4).
    for (const bad of ["en:tomato-sauces", "en:tomatoes-and-their-products"])
      if (e.offTags.includes(bad)) r.errors.push(`${e.id}: ${bad} must never be an offTag`);
    // excludeTags nie może wycinać samego offTag ani jego przodka (pozycja byłaby martwa).
    for (const x of e.excludeTags)
      for (const t of e.offTags)
        if (x === t || anc(t).has(x)) r.errors.push(`${e.id}: excludeTag ${x} is ${x === t ? "equal to" : "an ancestor of"} offTag ${t} — entry can never match`);
    // Wymóg dla mięsa i ryb z instrukcji.
    if (e.group === "mięso" || e.group === "ryby") {
      const required = ["en:prepared-meats", "en:meat-preparations", "en:sausages", "en:hams", "en:smoked-fishes", "en:canned-foods", "en:meals"].filter((t) => tax[t]);
      for (const q of required) if (!e.excludeTags.includes(q)) r.errors.push(`${e.id}: meat/fish entry must exclude ${q}`);
      if (!e.confirmOnScan) r.errors.push(`${e.id}: meat/fish entry must have confirmOnScan`);
    }
    // 3. Gałęzie przetworów wśród potomków muszą być wykluczone.
    if (PROCESSED_CHECK_GROUPS.has(e.group)) {
      for (const t of e.offTags) {
        if (!tax[t]) continue;
        const tUp = new Set([t, ...anc(t)]);
        for (const d of desc(t)) {
          const dUp = new Set([d, ...anc(d)]);
          const procHere = processed.filter((p) => dUp.has(p) && !tUp.has(p));
          if (!procHere.length) continue;
          const covered = e.excludeTags.some((x) => dUp.has(x));
          if (!covered) r.errors.push(`${e.id}: descendant ${d} of ${t} lies under processed branch ${procHere.join(", ")} — add it (or the branch) to excludeTags`);
        }
      }
    }
    // Formy: same małe litery, namePl wśród form.
    for (const f of e.formsPl) if (f !== f.toLowerCase().normalize("NFC")) r.errors.push(`${e.id}: form "${f}" must be lowercase NFC`);
    if (!e.formsPl.includes(e.namePl.toLowerCase())) r.warnings.push(`${e.id}: namePl "${e.namePl}" missing from formsPl`);
    // Wersje bez polskich znaków.
    const formSet = new Set(e.formsPl);
    for (const f of e.formsPl) {
      const ascii = stripPl(f);
      if (ascii !== f && !formSet.has(ascii)) r.errors.push(`${e.id}: form "${f}" lacks diacritic-free variant "${ascii}"`);
    }
    // Wegańskie ⊂ wegetariańskie, także dla „maybe”.
    if (e.diet.vegan === true && e.diet.vegetarian !== true) r.errors.push(`${e.id}: vegan=true requires vegetarian=true`);
    if (e.diet.vegan === "maybe" && e.diet.vegetarian === false) r.errors.push(`${e.id}: vegan=maybe contradicts vegetarian=false`);
    if (e.staple && e.perishable) r.warnings.push(`${e.id}: staple and perishable at once`);
  }

  // 4. Duplikaty namePl i formsPl.
  const names = new Map<string, string[]>();
  for (const e of entries) names.set(e.namePl.toLowerCase(), [...(names.get(e.namePl.toLowerCase()) ?? []), e.id]);
  for (const [n, list] of names) if (list.length > 1) r.errors.push(`duplicate namePl "${n}": ${list.join(", ")}`);
  const forms = new Map<string, string[]>();
  for (const e of entries) for (const f of new Set(e.formsPl)) forms.set(f, [...(forms.get(f) ?? []), e.id]);
  for (const [f, list] of forms) if (list.length > 1) r.errors.push(`form "${f}" in several entries: ${list.join(", ")}`);
  // Wolny tag w dwóch pozycjach.
  const freeOwner = new Map<string, string[]>();
  for (const e of entries) for (const f of e.freeTags ?? []) freeOwner.set(f, [...(freeOwner.get(f) ?? []), e.id]);
  for (const [f, list] of freeOwner) if (list.length > 1) r.errors.push(`freeTag "${f}" in several entries: ${list.join(", ")}`);
  // Tag offTags w dwóch pozycjach.
  const tagOwner = new Map<string, string[]>();
  for (const e of entries) for (const t of e.offTags) tagOwner.set(t, [...(tagOwner.get(t) ?? []), e.id]);
  for (const [t, list] of tagOwner) if (list.length > 1) r.errors.push(`offTag ${t} used by several entries: ${list.join(", ")}`);

  // 5. Liczba potomków.
  for (const e of entries) {
    const n = new Set(e.offTags.flatMap((t) => (tax[t] ? [...desc(t)] : []))).size;
    const line = `${e.id.padEnd(40)} ${String(n).padStart(4)} descendants  (${e.namePl})`;
    if (n >= 100) r.warnings.push(`very broad: ${line}`);
    r.info.push(line);
  }

  // 6. Pozycje będące przodkami innych.
  const owner = new Map<string, VocabEntry>();
  for (const e of entries) for (const t of e.offTags) owner.set(t, e);
  for (const a of entries) {
    for (const b of entries) {
      if (a === b) continue;
      // b leży pod a, chyba że a jawnie wyklucza tę gałąź (wtedy produkty b nie spełniają a).
      const isAncestor = b.offTags.some(
        (tb) =>
          tax[tb] &&
          a.offTags.some((ta) => anc(tb).has(ta)) &&
          !a.excludeTags.some((x) => x === tb || anc(tb).has(x)),
      );
      if (!isAncestor) continue;
      if (a.broaderThan?.includes(b.id)) r.info.push(`ancestor (accepted): ${a.id} ⊃ ${b.id}`);
      else r.errors.push(`${a.id} (${a.namePl}) is an ancestor of ${b.id} (${b.namePl}) without broaderThan decision`);
    }
    for (const x of a.broaderThan ?? []) if (!ids.has(x)) r.errors.push(`${a.id}: broaderThan ${x} is not an entry`);
  }

  // 7. Flagi diety a ingredients.json.
  // „maybe” w OFF to brak rozstrzygnięcia, nie sprzeczność — trafia do info (--verbose) i notatek.
  for (const d of dietDiscrepancies(entries, ing)) {
    const msg = `diet: ${d.id} (${d.namePl}) ${d.prop}=${d.ours} but ${d.offIngredient} says ${d.prop}:${d.off}`;
    if (d.off === "maybe" || d.ours === "maybe") r.info.push(msg);
    else r.warnings.push(msg);
  }
  return r;
}

export function ambiguousNodes(entries: VocabEntry[], tax: Taxonomy) {
  const memoA = new Map<string, Set<string>>();
  const under = new Map<string, Set<string>>();
  for (const e of entries) {
    for (const t of [...e.offTags, ...(e.withinTags ?? [])]) {
      if (!tax[t]) continue;
      for (const a of [t, ...ancestors(tax, t, memoA)]) {
        const s = under.get(a) ?? new Set<string>();
        s.add(e.id);
        under.set(a, s);
      }
    }
  }
  const byTag = new Map(entries.flatMap((e) => e.offTags.map((t) => [t, e.id] as const)));
  return [...under]
    .filter(([, s]) => s.size > 1)
    .map(([node, s]) => ({
      node,
      namePl: tax[node]?.name?.pl ?? null,
      nameEn: tax[node]?.name?.en ?? null,
      /** Pozycja słownika, której offTag to dokładnie ten węzeł (pozycja ogólna), jeśli jest. */
      generalEntry: byTag.get(node) ?? null,
      entries: [...s].sort(),
    }))
    .sort((a, b) => b.entries.length - a.entries.length || a.node.localeCompare(b.node));
}

export const stripPl = stripDiacritics;

function cmdValidate() {
  const tax = loadTaxonomy("categories.json");
  const ing = loadTaxonomy("ingredients.json");
  const entries = readDraft();
  const rep = validate(entries, tax, ing);
  const amb = ambiguousNodes(entries, tax);
  writeFileSync(AMBIGUOUS, JSON.stringify(amb, null, 2) + "\n");

  const verbose = process.argv.includes("--verbose");
  if (verbose) for (const l of rep.info) console.log(l);
  for (const w of rep.warnings) console.log(`WARN  ${w}`);
  for (const e of rep.errors) console.log(`ERROR ${e}`);
  console.log(`\n${entries.length} entries, ${rep.errors.length} errors, ${rep.warnings.length} warnings, ${amb.length} ambiguous nodes → ${path.relative(process.cwd(), AMBIGUOUS)}`);
  if (rep.errors.length) {
    process.exitCode = 1;
    return;
  }
  const out = entries.map(({ branch: _b, ...rest }) => rest);
  writeFileSync(FINAL, JSON.stringify(out, null, 2) + "\n");
  console.log(`wrote ${path.relative(process.cwd(), FINAL)}`);
}

// ---------------------------------------------------------------------------
// add: dopisuje decyzje dla jednej gałęzi z pliku w formie skróconej.
// Uzupełnia wartości domyślne grup i wersje form bez polskich znaków.
// ---------------------------------------------------------------------------

/** Wymagane wykluczenia dla mięsa i ryb (instrukcja + sekcja 3). */
export const MEAT_FISH_EXCLUDES = [
  "en:prepared-meats", "en:meat-preparations", "en:sausages", "en:hams", "en:smoked-fishes", "en:canned-foods", "en:meals",
];
/** Dodatkowe wykluczenia domyślne per grupa (gałęzie przetworów wskazane przez walidator). */
const GROUP_EXTRA_EXCLUDES: Partial<Record<string, string[]>> = {
  "mięso": ["en:cooked-meats", "en:marinated-meats", "en:meats-in-sauce", "en:breaded-products"],
  "ryby": ["en:canned-fishes", "en:canned-seafood", "en:breaded-products"],
  "warzywa": ["en:prepared-vegetables", "en:canned-foods", "en:pickles", "en:dried-products", "en:chips-and-fries", "en:meals"],
  "owoce": ["en:canned-foods", "en:pickles", "en:dried-products", "en:meals"],
  "grzyby": ["en:prepared-vegetables", "en:canned-foods", "en:pickles", "en:dried-products", "en:meals"],
};
const MEAT_FISH_EXCLUDE_WORDS = [
  "parówki", "parówka", "parowki", "parowka", "kiełbasa", "kielbasa", "kiełbaski", "kielbaski", "wędzony", "wedzony",
  "wędzona", "wedzona", "wędzone", "wedzone", "pieczony", "pieczona", "pieczone", "grillowany", "grillowana", "panierowany",
  "panierowana", "panierowane", "nuggetsy", "nuggets", "w sosie", "pasztet", "szynka", "konserwa", "w puszce",
  "marynowany", "marynowana", "marynowane", "gotowany", "gotowana", "plastry", "wędlina", "wedlina", "kabanosy", "plastr", "plaster",
  "salami", "pierogi", "krokiety", "gyros", "kebab",
];

type DietFlags = z.infer<typeof Diet>;
const ALL_TRUE: DietFlags = { vegetarian: true, vegan: true, glutenFree: true, lactoseFree: true };
const GROUP_DEFAULTS: Record<(typeof GROUPS)[number], { diet: DietFlags; perishable: boolean }> = {
  "mięso": { diet: { vegetarian: false, vegan: false, glutenFree: true, lactoseFree: true }, perishable: true },
  "ryby": { diet: { vegetarian: false, vegan: false, glutenFree: true, lactoseFree: true }, perishable: true },
  "wędliny i przetwory": { diet: { vegetarian: false, vegan: false, glutenFree: true, lactoseFree: true }, perishable: true },
  "jaja": { diet: { vegetarian: true, vegan: false, glutenFree: true, lactoseFree: true }, perishable: true },
  "nabiał": { diet: { vegetarian: true, vegan: false, glutenFree: true, lactoseFree: false }, perishable: true },
  "zamienniki roślinne": { diet: ALL_TRUE, perishable: true },
  "tłuszcze": { diet: ALL_TRUE, perishable: false },
  "strączkowe": { diet: ALL_TRUE, perishable: false },
  "warzywa": { diet: ALL_TRUE, perishable: true },
  "grzyby": { diet: ALL_TRUE, perishable: true },
  "owoce": { diet: ALL_TRUE, perishable: true },
  "orzechy i nasiona": { diet: ALL_TRUE, perishable: false },
  "zboża": { diet: { ...ALL_TRUE, glutenFree: false }, perishable: false },
  "makarony": { diet: { ...ALL_TRUE, glutenFree: false }, perishable: false },
  "pieczywo": { diet: { ...ALL_TRUE, glutenFree: false }, perishable: true },
  "przyprawy": { diet: ALL_TRUE, perishable: false },
  "zioła": { diet: ALL_TRUE, perishable: true },
  "sosy i dodatki": { diet: ALL_TRUE, perishable: false },
  "słodkie i do pieczenia": { diet: ALL_TRUE, perishable: false },
  "inne": { diet: ALL_TRUE, perishable: false },
};

const ShortEntry = z
  .object({
    id: tag,
    namePl: z.string(),
    syn: z.array(z.string()).optional(),
    forms: z.array(z.string()),
    offTags: z.array(tag).optional(),
    ex: z.array(tag).optional(),
    exw: z.array(z.string()).optional(),
    ing: tag.optional(),
    group: z.enum(GROUPS),
    staple: z.boolean().optional(),
    perishable: z.boolean().optional(),
    confirm: z.boolean().optional(),
    diet: Diet.partial().optional(),
    free: z.array(freeTag).optional(),
    within: z.array(tag).optional(),
    broader: z.array(tag).optional(),
  })
  .strict();

function withAscii(forms: string[]) {
  const out: string[] = [];
  for (const f of forms.map((x) => x.toLowerCase().normalize("NFC").trim()).filter(Boolean)) {
    if (!out.includes(f)) out.push(f);
    const a = stripPl(f);
    if (!out.includes(a)) out.push(a);
  }
  return out;
}

export function expandShort(raw: unknown, branch: string, tax?: Taxonomy): VocabEntry {
  const s = ShortEntry.parse(raw);
  // Domyślne wykluczenia grupy pomijamy, jeśli wycięłyby samą pozycję (np. pomidory z puszki ⊂ canned-foods).
  const memo = new Map<string, Set<string>>();
  const ownUp = new Set((s.offTags ?? [s.id]).flatMap((t) => (tax ? [t, ...ancestors(tax, t, memo)] : [t])));
  const groupEx = (GROUP_EXTRA_EXCLUDES[s.group] ?? []).filter((x) => !ownUp.has(x) && (!tax || tax[x]));
  const meatFish = s.group === "mięso" || s.group === "ryby";
  const g = GROUP_DEFAULTS[s.group];
  const uniq = (xs: string[]) => [...new Set(xs)];
  const entry: VocabEntry = {
    id: s.id,
    namePl: s.namePl,
    synonymsPl: s.syn ?? [],
    formsPl: withAscii([s.namePl, ...s.forms]),
    offTags: s.offTags ?? [s.id],
    excludeTags: uniq([...(meatFish ? MEAT_FISH_EXCLUDES : []), ...groupEx, ...(s.ex ?? [])]),
    excludeWords: uniq([...(meatFish ? MEAT_FISH_EXCLUDE_WORDS : []), ...(s.exw ?? [])]),
    ...(s.ing ? { offIngredient: s.ing } : {}),
    group: s.group,
    staple: s.staple ?? false,
    perishable: s.perishable ?? (s.staple ? false : g.perishable),
    confirmOnScan: s.confirm ?? meatFish,
    diet: { ...g.diet, ...(s.diet ?? {}) },
    ...(s.broader ? { broaderThan: s.broader } : {}),
    ...(s.free ? { freeTags: s.free } : {}),
    ...(s.within ? { withinTags: s.within } : {}),
    branch,
  };
  return VocabEntry.parse(entry);
}

function cmdAdd() {
  const [branch, file] = process.argv.slice(3);
  if (!branch || !file) throw new Error("usage: add <branch> <short-entries.json> [--replace]");
  if (!BRANCHES.some((b) => b.name === branch)) throw new Error(`unknown branch ${branch}`);
  const replace = process.argv.includes("--replace");
  const existing = readDraft();
  if (existing.some((e) => e.branch === branch) && !replace)
    throw new Error(`branch ${branch} already in draft — use --replace to redo it`);
  const kept = existing.filter((e) => e.branch !== branch);
  const tax = loadTaxonomy("categories.json");
  // Plik: tablica pozycji albo { "defaults": {...}, "entries": [...] } (np. wspólna grupa).
  const json = JSON.parse(readFileSync(file, "utf8")) as unknown[] | { defaults?: object; entries: object[] };
  const rows = Array.isArray(json) ? json : json.entries.map((e) => ({ ...(json.defaults ?? {}), ...e }));
  const added = rows.map((r, i) => {
    try {
      return expandShort(r, branch, tax);
    } catch (e) {
      throw new Error(`entry #${i} ${(r as { id?: string }).id ?? "?"}: ${(e as Error).message}`);
    }
  });
  // Zachowaj powiązania z `link`, jeśli plik ich nie podaje.
  for (const a of added) {
    const prev = existing.find((e) => e.id === a.id && e.branch === branch);
    if (!a.offIngredient && prev?.offIngredient) a.offIngredient = prev.offIngredient;
  }
  const clash = added.filter((a) => kept.some((k) => k.id === a.id));
  if (clash.length) throw new Error(`ids already decided in other branches: ${clash.map((c) => c.id).join(", ")}`);
  writeFileSync(DRAFT, [...kept, ...added].map((e) => JSON.stringify(e)).join("\n") + "\n");
  console.log(`${branch}: ${added.length} entries written (draft total ${kept.length + added.length})`);
}

// ---------------------------------------------------------------------------
// upsert: punktowe zmiany w drafcie z pliku w data/changes/ (zapisany ślad decyzji).
// Plik: { "remove": [id…], "entries": [{ "branch": "...", "e": <ShortEntry> }…],
//         "patch": [{ "id": "...", "addExcludeTags": [...], "addExcludeWords": [...],
//                     "addForms": [...], "removeForms": [...], "addSynonyms": [...], "removeSynonyms": [...],
//                     "addBroader": [...] }…] }.
// Pozycja o tym samym id zostaje zastąpiona (offIngredient zachowany, jeśli plik go nie podaje).
// addForms dostają też wersje bez polskich znaków; removeForms usuwa formę razem z jej wersją bez polskich znaków
// (inne akcenty, np. „tomatpuré” → „tomatpure”, trzeba podać osobno).
// ---------------------------------------------------------------------------
function cmdUpsert() {
  const file = process.argv[3];
  if (!file) throw new Error("usage: upsert <data/changes/….json>");
  const tax = loadTaxonomy("categories.json");
  const json = JSON.parse(readFileSync(file, "utf8")) as {
    remove?: string[];
    entries: { branch: string; e: unknown }[];
    patch?: {
      id: string;
      addExcludeTags?: string[];
      addExcludeWords?: string[];
      addForms?: string[];
      removeForms?: string[];
      addSynonyms?: string[];
      removeSynonyms?: string[];
      addBroader?: string[];
    }[];
  };
  let draft = readDraft();
  for (const id of json.remove ?? []) {
    // Idempotentne: ponowne uruchomienie tego samego pliku daje ten sam draft.
    draft = draft.filter((d) => d.id !== id);
  }
  for (const { branch, e } of json.entries) {
    if (!BRANCHES.some((b) => b.name === branch)) throw new Error(`unknown branch ${branch}`);
    const entry = expandShort(e, branch, tax);
    const i = draft.findIndex((d) => d.id === entry.id);
    if (i >= 0) {
      if (!entry.offIngredient && draft[i]!.offIngredient) entry.offIngredient = draft[i]!.offIngredient;
      draft[i] = entry;
    } else draft.push(entry);
  }
  for (const p of json.patch ?? []) {
    const d = draft.find((x) => x.id === p.id);
    if (!d) throw new Error(`patch: ${p.id} not in draft`);
    d.excludeTags = [...new Set([...d.excludeTags, ...(p.addExcludeTags ?? [])])];
    d.excludeWords = [...new Set([...d.excludeWords, ...(p.addExcludeWords ?? [])])];
    const drop = new Set(withAscii(p.removeForms ?? []));
    d.formsPl = withAscii([...d.formsPl.filter((f) => !drop.has(f)), ...(p.addForms ?? [])]);
    const dropSyn = new Set(p.removeSynonyms ?? []);
    d.synonymsPl = [...new Set([...d.synonymsPl.filter((x) => !dropSyn.has(x)), ...(p.addSynonyms ?? [])])];
    if (p.addBroader) d.broaderThan = [...new Set([...(d.broaderThan ?? []), ...p.addBroader])];
  }
  writeFileSync(DRAFT, draft.map((d) => JSON.stringify(d)).join("\n") + "\n");
  console.log(`upsert: -${json.remove?.length ?? 0} +${json.entries.length} → draft ${draft.length} entries`);
}

// ---------------------------------------------------------------------------
// link: łączy pozycje z ingredients.json (offIngredient) — Wikidata, potem identyfikator
// w liczbie pojedynczej, potem nazwa angielska. Zapisuje tylko dopasowania jednoznaczne.
// ---------------------------------------------------------------------------

function singularCandidates(slug: string): string[] {
  const out = new Set<string>([slug]);
  if (slug.endsWith("ies")) out.add(slug.slice(0, -3) + "y");
  if (slug.endsWith("oes")) out.add(slug.slice(0, -2));
  if (slug.endsWith("es")) out.add(slug.slice(0, -2));
  if (slug.endsWith("s")) out.add(slug.slice(0, -1));
  return [...out];
}

export function proposeIngredient(e: VocabEntry, tax: Taxonomy, ing: Taxonomy): { id: string; via: string } | null {
  const tags = e.offTags.filter((t) => tax[t]);
  // 1. Wikidata
  const wd = new Map<string, string[]>();
  for (const [id, n] of Object.entries(ing)) {
    const q = n.wikidata?.en;
    if (q) wd.set(q, [...(wd.get(q) ?? []), id]);
  }
  for (const t of tags) {
    const q = tax[t]?.wikidata?.en;
    const hits = q ? (wd.get(q) ?? []).filter((x) => x.startsWith("en:")) : [];
    if (hits.length === 1) return { id: hits[0]!, via: `wikidata ${q}` };
  }
  // 2. Identyfikator w liczbie pojedynczej
  for (const t of tags) {
    const [lang, slug] = t.split(":") as [string, string];
    for (const c of singularCandidates(slug)) if (ing[`${lang === "xx" ? "en" : lang}:${c}`]) return { id: `${lang === "xx" ? "en" : lang}:${c}`, via: "slug" };
  }
  // 3. Nazwa angielska węzła = nazwa/synonim składnika
  const byName = new Map<string, Set<string>>();
  for (const [id, n] of Object.entries(ing)) {
    if (!id.startsWith("en:")) continue;
    for (const nm of [n.name?.en, ...(n.synonyms?.en ?? [])]) if (nm) byName.set(nm.toLowerCase(), new Set([...(byName.get(nm.toLowerCase()) ?? []), id]));
  }
  for (const t of tags) {
    const nm = tax[t]?.name?.en?.toLowerCase();
    for (const c of nm ? singularCandidates(nm) : []) {
      const hits = byName.get(c);
      if (hits?.size === 1) return { id: [...hits][0]!, via: `name "${c}"` };
    }
  }
  return null;
}

function cmdLink() {
  const tax = loadTaxonomy("categories.json");
  const ing = loadTaxonomy("ingredients.json");
  const entries = readDraft();
  let added = 0;
  for (const e of entries) {
    if (e.offIngredient) continue;
    const p = proposeIngredient(e, tax, ing);
    if (!p) {
      console.log(`  no link   ${e.id} (${e.namePl})`);
      continue;
    }
    e.offIngredient = p.id;
    added++;
    console.log(`  linked    ${e.id} → ${p.id}  [${p.via}]`);
  }
  writeFileSync(DRAFT, entries.map((e) => JSON.stringify(e)).join("\n") + "\n");
  console.log(`${added} offIngredient links added; ${entries.filter((e) => e.offIngredient).length}/${entries.length} linked`);
}

/** Flaga vegan/vegetarian z ingredients.json, dziedziczona po rodzicach jak w OFF. */
export function ingredientFlag(ing: Taxonomy, id: string, prop: "vegan" | "vegetarian", seen = new Set<string>()): string | null {
  if (seen.has(id)) return null;
  seen.add(id);
  const v = ing[id]?.[prop]?.en;
  if (v) return v;
  for (const p of ing[id]?.parents ?? []) {
    const r = ingredientFlag(ing, p, prop, seen);
    if (r) return r;
  }
  return null;
}

export function dietDiscrepancies(entries: VocabEntry[], ing: Taxonomy) {
  const out: { id: string; namePl: string; offIngredient: string; prop: string; ours: boolean | "maybe"; off: string }[] = [];
  for (const e of entries) {
    if (!e.offIngredient) continue;
    for (const prop of ["vegan", "vegetarian"] as const) {
      const off = ingredientFlag(ing, e.offIngredient, prop);
      if (!off) continue;
      const ours = e.diet[prop];
      const agree = (off === "yes" && ours === true) || (off === "no" && ours === false) || (off === "maybe" && ours === "maybe");
      if (!agree) out.push({ id: e.id, namePl: e.namePl, offIngredient: e.offIngredient, prop, ours, off });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
const cmd = process.argv[2];
const commands: Record<string, () => void | Promise<void>> = {
  candidates: cmdCandidates,
  status: cmdStatus,
  validate: cmdValidate,
  add: cmdAdd,
  upsert: cmdUpsert,
  link: cmdLink,
  coverage: () => cmdCoverage(),
};
if (!cmd || !commands[cmd]) {
  console.error(`usage: tsx src/02-vocabulary.ts <${Object.keys(commands).join("|")}>`);
  process.exit(2);
}
Promise.resolve(commands[cmd]!()).catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

// ---------------------------------------------------------------------------
// coverage: pomiar na 36 produktach z dodatku 17.1 (same tagi z tabeli, bez sieci).
// ---------------------------------------------------------------------------
interface Fixture {
  ean: string;
  name: string;
  tags: string[];
  expected: string[];
  note?: string;
}

function cmdCoverage() {
  const tax = loadTaxonomy("categories.json");
  const entries = readDraft();
  const amb = ambiguousNodes(entries, tax);
  const m = new Matcher(entries, tax, amb);
  const fx = JSON.parse(readFileSync(path.join(ROOT_SRC, "fixtures", "kitchen-17-1.json"), "utf8")) as Fixture[];
  const name = (id: string) => entries.find((e) => e.id === id)?.namePl ?? id;

  type Verdict = "trafienie" | "ogólna" | "pytanie" | "pomyłka" | "brak" | "poprawnie brak";
  const judge = (o: Outcome, f: Fixture): Verdict => {
    if (!f.expected.length) return o.kind === "entry" || o.kind === "general" ? "pomyłka" : "poprawnie brak";
    if (o.kind === "entry" || o.kind === "general") {
      if (!f.expected.includes(o.id)) return "pomyłka";
      return o.kind === "general" && f.expected[0] !== o.id ? "ogólna" : "trafienie";
    }
    return o.kind === "ambiguous" ? "pytanie" : "brak";
  };
  const show = (o: Outcome) =>
    o.kind === "entry" || o.kind === "general" ? `${name(o.id)}${o.kind === "general" ? " (ogólna)" : ""}` : o.kind === "ambiguous" ? `? ${o.candidates.map(name).join(" / ")}` : "—";

  const rows = fx.map((f) => {
    const t = m.byTags(f.tags);
    const c = m.combined(f.name, f.tags);
    return { f, t, c, vt: judge(t, f), vc: judge(c, f) };
  });
  const count = (key: "vt" | "vc") => {
    const out: Record<string, number> = {};
    for (const r of rows) out[r[key]] = (out[r[key]] ?? 0) + 1;
    return out;
  };
  const ingredients = rows.filter((r) => r.f.expected.length).length;
  const ct = count("vt");
  const cc = count("vc");
  const hitT = (ct["trafienie"] ?? 0) + (ct["ogólna"] ?? 0);
  const hitC = (cc["trafienie"] ?? 0) + (cc["ogólna"] ?? 0);
  const pct = (a: number) => `${Math.round((100 * a) / ingredients)}%`;

  const md: string[] = [];
  md.push("# Pokrycie słownika — 36 produktów z dodatku 17.1");
  md.push("");
  md.push(`Wygenerowane przez \`npm run vocab:coverage\` (${new Date().toISOString().slice(0, 10)}), słownik: ${entries.length} pozycji. Bez sieci: tagi to wyłącznie te z tabeli 17.1 (najbardziej szczegółowe), uzupełnione o przodków z \`categories.json\` — tak jak \`categories_tags\` z API. Tagi spoza taksonomii nie mają przodków; liczą się tylko przez \`freeTags\` pozycji (np. \`ko:고추장\` → gochujang).`);
  md.push("");
  md.push("Kaskada: uproszczona wersja 15.2 + 15.5 z `src/vocab-match.ts` — najbardziej szczegółowa pozycja z tagów, `excludeTags`, węzły niejednoznaczne z `data/ambiguous-nodes.json`, dopasowanie nazwy po `formsPl` (najdłuższa fraza, `excludeWords`, pierwszy rzeczownik wygrywa). Bez trygramów i bez form obcojęzycznych (`formsOther`).");
  md.push("");
  md.push("## Wynik");
  md.push("");
  md.push(`Składników w próbce: ${ingredients} (36 minus Coca-Cola i sos tysiąca wysp, które nie powinny trafić w słownik).`);
  md.push("");
  md.push("| Wskaźnik | Same tagi | Tagi + nazwa |");
  md.push("| --- | --- | --- |");
  md.push(`| Trafia w poprawną pozycję | ${hitT}/${ingredients} (${pct(hitT)}) | ${hitC}/${ingredients} (${pct(hitC)}) |`);
  md.push(`| — w tym tylko pozycja ogólna, choć jest szczegółowa | ${ct["ogólna"] ?? 0} | ${cc["ogólna"] ?? 0} |`);
  md.push(`| Pytanie do użytkownika (węzeł niejednoznaczny) | ${ct["pytanie"] ?? 0} | ${cc["pytanie"] ?? 0} |`);
  md.push(`| Brak rozpoznania | ${ct["brak"] ?? 0} | ${cc["brak"] ?? 0} |`);
  md.push(`| **Pomyłka** (zła pozycja) | ${ct["pomyłka"] ?? 0} | ${cc["pomyłka"] ?? 0} |`);
  md.push(`| Nie-składnik poprawnie odrzucony | ${ct["poprawnie brak"] ?? 0}/2 | ${cc["poprawnie brak"] ?? 0}/2 |`);
  md.push("");
  md.push("## Produkt po produkcie");
  md.push("");
  md.push("| Nazwa | Tagi (17.1) | Same tagi | Ocena | Tagi + nazwa | Ocena | Dlaczego |");
  md.push("| --- | --- | --- | --- | --- | --- | --- |");
  for (const r of rows) {
    const tags = r.f.tags.length ? r.f.tags.map((t) => `\`${t}\``).join(", ") : "—";
    md.push(`| ${r.f.name} | ${tags} | ${show(r.t)} | ${r.vt} | ${show(r.c)} | ${r.vc} | ${r.c.via.replace(/\|/g, "/")} |`);
  }
  md.push("");
  // Dodatkowe próby zbudowane z opisów w 17.2 (mięso i ryby) — nie są skanami.
  const fx2 = JSON.parse(readFileSync(path.join(ROOT_SRC, "fixtures", "meat-fish-17-2.json"), "utf8")) as Fixture[];
  const rows2 = fx2.map((f) => ({ f, t: m.byTags(f.tags), c: m.combined(f.name, f.tags) }));
  const v2 = rows2.map((r) => ({ ...r, vt: judge(r.t, r.f), vc: judge(r.c, r.f) }));
  const c2 = (key: "vt" | "vc", v: string) => v2.filter((r) => r[key] === v).length;
  md.push("## Mięso i ryby — próby z opisów 17.2");
  md.push("");
  md.push(`${fx2.length} przypadków odtworzonych z obserwacji w tabeli 17.2 (nazwa i tagi takie, jak opisano; to nie są prawdziwe skany). „Poprawnie brak” = przetwór, który pozycja surowa powinna odrzucić.`);
  md.push("");
  md.push("| Wskaźnik | Same tagi | Tagi + nazwa |");
  md.push("| --- | --- | --- |");
  for (const v of ["trafienie", "ogólna", "poprawnie brak", "pytanie", "brak", "pomyłka"]) md.push(`| ${v} | ${c2("vt", v)} | ${c2("vc", v)} |`);
  md.push("");
  md.push("| Nazwa | Tagi | Same tagi | Ocena | Tagi + nazwa | Ocena | Dlaczego |");
  md.push("| --- | --- | --- | --- | --- | --- | --- |");
  for (const r of v2) {
    const tags = r.f.tags.length ? r.f.tags.map((t) => `\`${t}\``).join(", ") : "—";
    md.push(`| ${r.f.name} | ${tags} | ${show(r.t)} | ${r.vt} | ${show(r.c)} | ${r.vc} | ${r.c.via.replace(/\|/g, "/")} |`);
  }
  md.push("");
  writeFileSync(path.join(NOTES_DIR, "vocabulary-coverage.generated.md"), md.join("\n"));
  console.log(md.join("\n"));
}
