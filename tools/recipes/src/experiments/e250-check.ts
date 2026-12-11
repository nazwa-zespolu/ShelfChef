/**
 * Eksperyment e250: czy skład (ingredients_tags, additives_tags) odróżnia
 * surowe mięso i ryby od przetworów lepiej niż tagi kategorii.
 * Poradnik: recipe_module/recipe-dataset.md, sekcje 3, 15.8, 17.2.
 *
 * Uruchomienie (Node >= 22.18, bez zależności — TS uruchamiany przez strip-types):
 *   node tools/recipes/src/experiments/e250-check.ts fetch    # wyszukiwarka OFF -> .cache/experiments/
 *   node tools/recipes/src/experiments/e250-check.ts dump     # produkty do ręcznego etykietowania
 *   node tools/recipes/src/experiments/e250-check.ts analyze  # reguły vs etykiety -> tabela markdown
 *
 * Ścieżki są względne wobec tools/recipes (katalog .cache/ jest w .gitignore pakietu).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PKG_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const CACHE_DIR = join(PKG_ROOT, ".cache/experiments/e250");
const LABELS_PATH = join(PKG_ROOT, "data/experiments/meat-labels.jsonl");

// Ten sam User-Agent co src/infrastructure/OpenFoodFactsClient.ts.
const USER_AGENT = "MDstudy/1.0 (kubakar2005@gmail.com)";
const SEARCH_URL = "https://world.openfoodfacts.org/cgi/search.pl";
// OFF: 10 zapytań wyszukiwania na minutę na IP. Przy 7 s odstępu search.pl odpowiadał
// seriami 503, więc trzymamy 12 s (5/min).
const SEARCH_INTERVAL_MS = 12_000;
const PAGE_SIZE = 8;

const QUERIES = [
  "filet z kurczaka", "pierś z kurczaka", "udka", "udko z kurczaka", "mięso mielone", "schab",
  "karkówka", "boczek", "wołowina", "indyk", "łosoś", "dorsz", "pstrąg",
  "szynka", "kiełbasa", "parówki", "polędwica", "łosoś wędzony", "tuńczyk",
];

// Pola `ingredients` (lista zagnieżdżona) nie prosimy: search.pl odpowiada wtedy 503 dla części zapytań.
const FIELDS = [
  "code", "product_name", "product_name_pl", "categories_tags", "ingredients_tags",
  "additives_tags", "ingredients_n", "ingredients_text", "ingredients_text_pl",
].join(",");

type OffProduct = {
  code: string;
  product_name?: string;
  product_name_pl?: string;
  categories_tags?: string[];
  ingredients_tags?: string[];
  additives_tags?: string[];
  ingredients_n?: number | string;
  ingredients_text?: string;
  ingredients_text_pl?: string;
};
type Product = OffProduct & { query: string };
type Label = "surowy" | "przetworzony" | "niejasny";
// inScope: false — produkt z wyników wyszukiwania, który nie jest mięsem ani rybą (zupka, przyprawa); pomijany.
type LabelRow = { code: string; name: string; query: string; label: Label; inScope?: boolean; note?: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const slug = (q: string) => q.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l").replace(/\W+/g, "-");

async function fetchAll(): Promise<void> {
  mkdirSync(CACHE_DIR, { recursive: true });
  let last = 0;
  for (const query of QUERIES) {
    const file = join(CACHE_DIR, `search-${slug(query)}.json`);
    if (existsSync(file)) {
      console.log(`cache  ${query}`);
      continue;
    }
    const wait = last + SEARCH_INTERVAL_MS - Date.now();
    if (wait > 0) await sleep(wait);
    const params = new URLSearchParams({
      search_terms: query,
      search_simple: "1",
      action: "process",
      json: "1",
      page_size: String(PAGE_SIZE),
      tagtype_0: "countries",
      tag_contains_0: "contains",
      tag_0: "poland",
    });
    // `fields` z dosłownymi przecinkami: przy %2C search.pl ignoruje listę pól i zwraca 503 na dużych rekordach.
    const url = `${SEARCH_URL}?${params}&fields=${FIELDS}`;
    let res: Response | undefined;
    // search.pl bywa niestabilny: ten sam URL daje raz 503, raz 200. Ponawiamy w rytmie limitu.
    for (let attempt = 1; attempt <= 6; attempt++) {
      if (attempt > 1) await sleep(last + SEARCH_INTERVAL_MS - Date.now());
      last = Date.now();
      res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
      if (res.status !== 503 && res.status !== 429) break;
      console.log(`retry  ${query}: ${res.status}`);
    }
    if (!res || !res.ok) throw new Error(`OFF ${res?.status} dla "${query}"`);
    const body = await res.json();
    writeFileSync(file, JSON.stringify({ query, fetchedAt: new Date().toISOString(), body }, null, 1));
    console.log(`fetch  ${query}: ${body.products?.length ?? 0} z ${body.count}`);
  }
}

function loadProducts(): Product[] {
  const seen = new Set<string>();
  const out: Product[] = [];
  for (const query of QUERIES) {
    const file = join(CACHE_DIR, `search-${slug(query)}.json`);
    if (!existsSync(file)) continue;
    const { body } = JSON.parse(readFileSync(file, "utf8"));
    for (const p of (body.products ?? []) as OffProduct[]) {
      if (!p.code || seen.has(p.code)) continue;
      seen.add(p.code);
      out.push({ ...p, query });
    }
  }
  return out;
}

const nameOf = (p: OffProduct) => (p.product_name_pl || p.product_name || "").trim();
const textOf = (p: OffProduct) => (p.ingredients_text_pl || p.ingredients_text || "").trim();

// ---------- reguły ----------

const TAGS_A = ["en:prepared-meats", "en:meat-preparations", "en:sausages", "en:hams", "en:smoked-fishes", "en:canned-foods"];
const WORDS_B = [
  /wędzon/, /parów/, /kiełbas/, /szynk/, /polędwic/, /pieczon/, /gotowan/, /w sosie/, /marynowan/, /pasztet/,
];
const ADDITIVES_C = ["en:e250", "en:e251", "en:e252", "en:e450", "en:e451", "en:e452"];

// Reguła d liczy składniki w `ingredients_tags`. OFF rozwija tam każdy składnik o przodków
// (en:chicken-breast-fillet -> en:chicken-fillet -> en:chicken-meat -> en:poultry ...), a `ingredients_n`
// liczy też podskładniki, więc oba zawyżają liczbę. Zostawiamy liście: tagi, które nie są przodkiem
// innego tagu z listy (wg taksonomii ingredients.json). Działa niezależnie od języka etykiety.
const TAXONOMY_URL = "https://static.openfoodfacts.org/data/taxonomies/ingredients.json";
const TAXONOMY_PATH = join(PKG_ROOT, ".cache/experiments/ingredients.json");
const MEAT_FISH_ROOTS = new Set(["en:meat", "en:fish", "en:seafood", "en:poultry", "en:offal"]);
const SALT_ROOTS = new Set(["en:salt"]);
// Klasy funkcyjne dodatków stoją obok e-numerów (en:preservative + en:e250), nie są ich rodzicami.
const ADDITIVE_CLASSES = new Set([
  "en:preservative", "en:antioxidant", "en:stabiliser", "en:thickener", "en:acidity-regulator",
  "en:flavour-enhancer", "en:emulsifier", "en:colour", "en:gelling-agent", "en:humectant", "en:raising-agent",
]);
// Tagi spoza taksonomii (pl:mięso-z-nogi-kurczaka) rozpoznajemy po słowach.
const MEAT_FISH_WORD = /mi[eę]s|kurcz|indy|wieprz|wo[lł]ow|[lł]oso|dorsz|pstr[aą]g|tu[nń]czyk|ryb|schab|boczek|szynk|meat|fish/;

type Taxonomy = Record<string, { parents?: string[] }>;
let taxonomy: Taxonomy | undefined;
async function ensureTaxonomy(): Promise<void> {
  if (existsSync(TAXONOMY_PATH)) return;
  mkdirSync(dirname(TAXONOMY_PATH), { recursive: true });
  const res = await fetch(TAXONOMY_URL, { headers: { "User-Agent": USER_AGENT } });
  if (!res.ok) throw new Error(`taksonomia ${res.status}`);
  writeFileSync(TAXONOMY_PATH, await res.text());
}
function tax(): Taxonomy {
  taxonomy ??= JSON.parse(readFileSync(TAXONOMY_PATH, "utf8")) as Taxonomy;
  return taxonomy;
}
const ancestorCache = new Map<string, Set<string>>();
function ancestors(tag: string): Set<string> {
  const hit = ancestorCache.get(tag);
  if (hit) return hit;
  const out = new Set<string>();
  const stack = [...(tax()[tag]?.parents ?? [])];
  while (stack.length) {
    const t = stack.pop()!;
    if (out.has(t)) continue;
    out.add(t);
    stack.push(...(tax()[t]?.parents ?? []));
  }
  ancestorCache.set(tag, out);
  return out;
}

function hasComposition(p: OffProduct): boolean {
  return (p.ingredients_tags?.length ?? 0) > 0 || textOf(p).length > 0;
}

function leafIngredients(p: OffProduct): string[] {
  const tags = p.ingredients_tags ?? [];
  const inner = new Set<string>();
  for (const t of tags) for (const a of ancestors(t)) inner.add(a);
  return tags.filter((t) => !inner.has(t) && !ADDITIVE_CLASSES.has(t));
}

function isMeatFish(tag: string): boolean {
  if (MEAT_FISH_ROOTS.has(tag) || [...ancestors(tag)].some((a) => MEAT_FISH_ROOTS.has(a))) return true;
  return !tax()[tag] && MEAT_FISH_WORD.test(tag);
}
const isSalt = (tag: string) => SALT_ROOTS.has(tag) || [...ancestors(tag)].some((a) => SALT_ROOTS.has(a));

function nonMeatIngredients(p: OffProduct): string[] | null {
  if (!(p.ingredients_tags?.length)) return null;
  return leafIngredients(p).filter((t) => !isMeatFish(t) && !isSalt(t));
}
const nonMeatIngredientCount = (p: OffProduct) => nonMeatIngredients(p)?.length ?? null;

const ruleA = (p: OffProduct) => (p.categories_tags ?? []).some((t) => TAGS_A.includes(t));
const ruleB = (p: OffProduct) => WORDS_B.some((re) => re.test(nameOf(p).toLowerCase()));
const ruleC = (p: OffProduct) => (p.additives_tags ?? []).some((t) => ADDITIVES_C.includes(t));
const ruleD = (p: OffProduct) => (nonMeatIngredientCount(p) ?? 0) > 2;

// b′: te same słowa, ale nazwa bez polskich znaków („Parowki”), a „polędwica” nie liczy się przy rybie
// („Dorsz polędwica” to kawałek, nie wędlina). Poprawki implementacji, nie nowe słowa.
const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l");
const WORDS_B_FOLDED = ["wedzon", "parow", "kielbas", "szynk", "poledwic", "pieczon", "gotowan", "w sosie", "marynowan", "pasztet"];
const FISH_WORD = /dorsz|losos|pstrag|tunczyk|mintaj|morszczuk|ryb|sledz|makrel|halibut|sandacz/;
const ruleB2 = (p: OffProduct) => {
  const n = fold(nameOf(p));
  return WORDS_B_FOLDED.some((w) => n.includes(w) && !(w === "poledwic" && FISH_WORD.test(n)));
};

const RULES: Array<[string, (p: OffProduct) => boolean]> = [
  ["a) tagi", ruleA],
  ["b) nazwa", ruleB],
  ["c) dodatki", ruleC],
  ["d) skład > 2", ruleD],
  ["c+d (sam skład)", (p) => ruleC(p) || ruleD(p)],
  ["a+b", (p) => ruleA(p) || ruleB(p)],
  ["a+b+c", (p) => ruleA(p) || ruleB(p) || ruleC(p)],
  ["a+b+c+d", (p) => ruleA(p) || ruleB(p) || ruleC(p) || ruleD(p)],
  ["b′) nazwa poprawiona", ruleB2],
  ["a+b′+c+d", (p) => ruleA(p) || ruleB2(p) || ruleC(p) || ruleD(p)],
];

function loadLabels(): Map<string, LabelRow> {
  const m = new Map<string, LabelRow>();
  for (const line of readFileSync(LABELS_PATH, "utf8").split("\n")) {
    if (!line.trim()) continue;
    const row = JSON.parse(line) as LabelRow;
    m.set(row.code, row);
  }
  return m;
}

function dump(): void {
  for (const p of loadProducts()) {
    const cats = (p.categories_tags ?? []).filter((t) => !/^en:(meats|poultries|meats-and-their-products|fishes-and-their-products|seafood|fishes)$/.test(t));
    console.log(JSON.stringify({
      code: p.code, q: p.query, name: nameOf(p), cats: cats.join(" "),
      add: (p.additives_tags ?? []).join(" "), n: p.ingredients_n,
      nonMeat: (nonMeatIngredients(p) ?? []).join(" "), nNonMeat: nonMeatIngredientCount(p),
      text: textOf(p).slice(0, 220),
    }));
  }
}

function analyze(): void {
  const products = loadProducts();
  const labels = loadLabels();
  const all = products.map((p) => ({ p, l: labels.get(p.code) })).filter((r) => r.l) as Array<{ p: Product; l: LabelRow }>;
  const missing = products.filter((p) => !labels.has(p.code));
  if (missing.length) console.warn(`Brak etykiety dla ${missing.length} produktów: ${missing.map((p) => p.code).join(", ")}`);
  const rows = all.filter((r) => r.l.inScope !== false);
  console.log(`Pobrane: ${products.length}, poza zakresem (nie mięso/ryba): ${all.length - rows.length}`);

  const count = (lab: Label) => rows.filter((r) => r.l.label === lab).length;
  const noComp = rows.filter((r) => !hasComposition(r.p));
  console.log(`Produktów: ${rows.length} (surowe ${count("surowy")}, przetworzone ${count("przetworzony")}, niejasne ${count("niejasny")})`);
  console.log(`Bez składu: ${noComp.length} (surowe ${noComp.filter((r) => r.l.label === "surowy").length}, przetworzone ${noComp.filter((r) => r.l.label === "przetworzony").length}, niejasne ${noComp.filter((r) => r.l.label === "niejasny").length})`);
  console.log(`Bez żadnej kategorii: ${rows.filter((r) => (r.p.categories_tags ?? []).length === 0).length}`);
  console.log(`Bez kategorii i bez składu: ${rows.filter((r) => (r.p.categories_tags ?? []).length === 0 && !hasComposition(r.p)).length}`);
  console.log();
  console.log("| Reguła | Trafienia (TP) | Fałszywe alarmy (FP) | Przeoczenia (FN) | Precyzja | Czułość | Czułość, gdy jest skład | Przeoczenia bez składu | Niejasne oznaczone |");
  console.log("| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  const misses: Record<string, string[]> = {};
  for (const [name, rule] of RULES) {
    let tp = 0, fp = 0, fn = 0, fnNoComp = 0, unclearFlagged = 0, tpComp = 0;
    const unclearList: string[] = [];
    const fpList: string[] = [];
    const fnList: string[] = [];
    for (const { p, l } of rows) {
      const hit = rule(p);
      if (l.label === "niejasny") { if (hit) { unclearFlagged++; unclearList.push(`${p.code} ${nameOf(p)}`); } continue; }
      if (hit && l.label === "przetworzony") { tp++; if (hasComposition(p)) tpComp++; }
      else if (hit && l.label === "surowy") { fp++; fpList.push(`${p.code} ${nameOf(p)}`); }
      else if (!hit && l.label === "przetworzony") {
        fn++; fnList.push(`${p.code} ${nameOf(p)}`);
        if (!hasComposition(p)) fnNoComp++;
      }
    }
    const prec = tp + fp ? ((100 * tp) / (tp + fp)).toFixed(0) + "%" : "—";
    const rec = tp + fn ? ((100 * tp) / (tp + fn)).toFixed(0) + "%" : "—";
    const recComp = tpComp + (fn - fnNoComp) ? ((100 * tpComp) / (tpComp + fn - fnNoComp)).toFixed(0) + "%" : "—";
    console.log(`| ${name} | ${tp} | ${fp} | ${fn} | ${prec} | ${rec} | ${recComp} | ${fnNoComp} | ${unclearFlagged} |`);
    misses[name] = [...fpList.map((s) => `FP ${s}`), ...fnList.map((s) => `FN ${s}`), ...unclearList.map((s) => `?? ${s}`)];
  }
  console.log();
  for (const [name, list] of Object.entries(misses)) {
    console.log(`## ${name}`);
    for (const s of list) console.log(`  ${s}`);
  }
  // Wrażliwość progu reguły d (produkty ze składem).
  console.log("\n## Próg reguły d: przetworzony, gdy składników poza mięsem/rybą i solą > k");
  for (const k of [0, 1, 2, 3, 5]) {
    const withComp = rows.filter((r) => r.l.label !== "niejasny" && (r.p.ingredients_tags?.length ?? 0) > 0);
    const hit = (r: { p: Product }) => (nonMeatIngredientCount(r.p) ?? 0) > k;
    const tp = withComp.filter((r) => r.l.label === "przetworzony" && hit(r)).length;
    const fn = withComp.filter((r) => r.l.label === "przetworzony" && !hit(r)).length;
    const fp = withComp.filter((r) => r.l.label === "surowy" && hit(r)).length;
    const raw = withComp.filter((r) => r.l.label === "surowy").length;
    console.log(`  k=${k}: TP ${tp}, FN ${fn}, FP ${fp} z ${raw} surowych ze składem`);
  }
  // Produkty, na których zawodzi każda reguła z osobna i każda kombinacja (wynik inny niż etykieta).
  console.log("\n## Zawodzą wszystkie reguły");
  for (const { p, l } of rows) {
    if (l.label === "niejasny") continue;
    const wantHit = l.label === "przetworzony";
    if (RULES.every(([, rule]) => rule(p) !== wantHit)) {
      console.log(`  ${l.label} ${p.code} ${nameOf(p)} | składu: ${hasComposition(p) ? "jest" : "brak"} | ${l.note ?? ""}`);
    }
  }
}

const cmd = process.argv[2];
if (cmd === "fetch") { await fetchAll(); await ensureTaxonomy(); }
else if (cmd === "dump") { await ensureTaxonomy(); dump(); }
else if (cmd === "analyze") { await ensureTaxonomy(); analyze(); }
else {
  console.error("Użycie: e250-check.ts fetch|dump|analyze");
  process.exitCode = 1;
}
