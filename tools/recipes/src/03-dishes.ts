/**
 * Lista dań (sekcja 5 poradnika recipe-dataset.md): siatka kotwica × posiłek → tytuły.
 *
 *   tsx src/03-dishes.ts grid             → .cache/dish-grid.json (plan: kotwice, komórki, pominięte, stan)
 *   tsx src/03-dishes.ts next [n]         → kolejne kotwice bez dań, z komórkami
 *   tsx src/03-dishes.ts add <plik.txt>   → dopisuje dania z odpowiedzi modelu do data/dishes.jsonl,
 *                                           kopia surowej odpowiedzi w .cache/dishes-raw/; kotwice, które mają
 *                                           już dania, są pomijane, chyba że podano --top-up
 *   tsx src/03-dishes.ts dedupe           → scala dania o tym samym znormalizowanym tytule
 *   tsx src/03-dishes.ts merge            → stosuje data/dish-merges.json (to samo danie pod inną nazwą,
 *                                           także spod innej kotwicy; `anchor` to kotwica dania `keep`)
 *   tsx src/03-dishes.ts stats            → notes/dishes-stats.md
 *
 * Format odpowiedzi modelu (zwarty, żeby nie powtarzać kluczy JSON 3000 razy):
 *
 *   @ en:chickens
 *   obiad | Rosół z kurczaka | Chicken broth with noodles | polska | 1 | m
 *
 * Pola: posiłek | titlePl | titleEn | kuchnia | classic (0/1) | dieta (m = mięso/ryba, v = wegetariańskie,
 * w = wegańskie). Dieta to szacunek z tytułu, potrzebny tylko do statystyk i sterowania proporcjami —
 * nie trafia do dishes.jsonl, bo prawdziwą dietę wylicza się ze składników przepisu (krok 3).
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync, copyFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { CACHE_DIR, DATA_DIR, NOTES_DIR, stripDiacritics } from "./common.js";

const VOCAB = path.join(DATA_DIR, "vocabulary.json");
const DISHES = path.join(DATA_DIR, "dishes.jsonl");
const MERGES = path.join(DATA_DIR, "dish-merges.json");
const GRID = path.join(CACHE_DIR, "dish-grid.json");
const RAW_DIR = path.join(CACHE_DIR, "dishes-raw");
const STATS = path.join(NOTES_DIR, "dishes-stats.md");

export const MEALS = ["śniadanie", "obiad", "kolacja", "przekąska-deser"] as const;
type Meal = (typeof MEALS)[number];

export const CUISINES = [
  "polska", "domowa", "włoska", "francuska", "hiszpańska", "portugalska", "grecka", "bałkańska", "węgierska",
  "niemiecka", "austriacka", "czeska", "ukraińska", "litewska", "gruzińska", "rosyjska", "skandynawska", "brytyjska",
  "żydowska", "turecka", "bliskowschodnia", "północnoafrykańska", "indyjska", "tajska", "wietnamska", "chińska",
  "japońska", "koreańska", "indonezyjska", "meksykańska", "amerykańska", "karaibska", "południowoamerykańska",
] as const;

const Dish = z.object({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  titlePl: z.string().min(3),
  titleEn: z.string().min(3),
  anchor: z.string(),
  meal: z.enum(MEALS),
  cuisine: z.enum(CUISINES),
  classic: z.boolean(),
});
type Dish = z.infer<typeof Dish>;

interface VocabEntry {
  id: string;
  namePl: string;
  group: string;
  staple: boolean;
}

// ---------------------------------------------------------------------------
// Siatka
// ---------------------------------------------------------------------------
/**
 * Grupy słownika, z których biorą się kotwice („kasze” i „makarony/ryż” to grupy „zboża” i „makarony”).
 * „wędliny i przetwory” dołączone po pierwszym przebiegu, bo bez nich dania mięsne były w mniejszości
 * (sekcja 5 zakłada ok. 30% wegetariańskich), a żurek, śledź czy tuńczyk nie miały kotwicy.
 */
const ANCHOR_GROUPS = ["mięso", "ryby", "wędliny i przetwory", "warzywa", "nabiał", "zboża", "strączkowe", "jaja", "makarony"];

const DEFAULT_MEALS: Record<string, Meal[]> = {
  mięso: ["obiad", "kolacja"],
  ryby: ["obiad", "kolacja"],
  warzywa: ["obiad", "kolacja"],
  nabiał: ["śniadanie", "kolacja", "przekąska-deser"],
  zboża: ["obiad", "kolacja"],
  strączkowe: ["obiad", "kolacja"],
  jaja: ["śniadanie", "obiad", "kolacja", "przekąska-deser"],
  makarony: ["obiad", "kolacja"],
  "wędliny i przetwory": ["obiad", "kolacja"],
};

/** Kotwice bez własnych dań: składniki pomocnicze albo zbyt wąskie, by nieść danie. */
const SKIP: Record<string, string> = {
  "en:canned-peas": "składnik pomocniczy sałatek; dania niesie groszek zielony",
  "en:tomato-pastes": "składnik pomocniczy sosów",
  "en:mixtures-of-vegetables-for-broth": "baza zup; zupy mają kotwicę w mięsie lub warzywie głównym",
  "en:mixed-vegetables": "mrożonka pomocnicza; dania niosą konkretne warzywa",
  "en:frozen-potato-fries": "półprodukt; dania niesie ziemniak",
  "en:bran": "dodatek do pieczywa i musli, nie niesie dania",
  "en:rye-flours": "mąka do pieczenia i zakwasu; żurek ma kotwicę w kiełbasie",
  "en:rice-flours": "mąka pomocnicza (zagęszczanie, panierka)",
  "en:garden-cress": "dodatek do jajek i kanapek; dania niesie jajko",
  "en:sprouts": "dodatek do kanapek i sałatek",
};

/** Posiłki inne niż domyślne dla grupy. Brak wpisu = DEFAULT_MEALS. */
const MEAL_OVERRIDES: Record<string, Meal[]> = {
  // mięso
  "en:chickens": ["obiad", "kolacja", "przekąska-deser"],
  "en:pork": ["obiad", "kolacja"],
  "en:chicken-liver": ["obiad", "kolacja"],
  "en:pork-liver": ["obiad", "kolacja"],
  "en:beef-livers": ["obiad"],
  "en:gizzards": ["obiad"],
  "en:geese": ["obiad"],
  "en:rabbit-meat": ["obiad"],
  "en:veal-meat": ["obiad"],
  "en:lamb-meat": ["obiad"],
  "en:pork-belly": ["obiad", "kolacja"],
  // ryby
  "en:salmons": ["śniadanie", "obiad", "kolacja"],
  "en:mackerels": ["obiad", "kolacja"],
  "en:carp": ["obiad"],
  "en:pike-perch": ["obiad"],
  "en:gilthead-seabream": ["obiad"],
  "en:tilapia": ["obiad"],
  "en:shrimps": ["obiad", "kolacja", "przekąska-deser"],
  "en:mussels": ["obiad"],
  "en:calamari": ["obiad", "przekąska-deser"],
  // wędliny i przetwory
  "en:frankfurter-sausages": ["śniadanie", "kolacja"],
  "en:hams": ["śniadanie", "obiad", "kolacja"],
  "en:salami": ["kolacja", "przekąska-deser"],
  "en:herring": ["obiad", "kolacja", "przekąska-deser"],
  "en:canned-sardines": ["kolacja"],
  "en:smoked-salmons": ["śniadanie", "kolacja", "przekąska-deser"],
  "en:smoked-mackerels": ["śniadanie", "kolacja"],
  "en:surimi": ["kolacja"],
  "pl:kabanosy": ["kolacja", "przekąska-deser"],
  "en:bacon": ["śniadanie", "obiad", "kolacja"],
  // warzywa
  "en:potatoes": ["śniadanie", "obiad", "kolacja", "przekąska-deser"],
  "en:tomatoes": ["śniadanie", "obiad", "kolacja", "przekąska-deser"],
  "en:cucumbers": ["śniadanie", "obiad", "kolacja"],
  "en:radishes": ["śniadanie", "kolacja"],
  "en:sweet-peppers": ["śniadanie", "obiad", "kolacja"],
  "en:scallions": ["śniadanie", "obiad", "kolacja"],
  "en:lettuces": ["obiad", "kolacja"],
  "en:rocket": ["obiad", "kolacja"],
  "en:corn-salad": ["kolacja"],
  "en:endives": ["kolacja"],
  "en:olives": ["kolacja", "przekąska-deser"],
  "en:dried-tomatoes": ["śniadanie", "obiad", "kolacja"],
  "en:canned-corn": ["obiad", "kolacja", "przekąska-deser"],
  "en:carrots": ["obiad", "kolacja", "przekąska-deser"],
  "en:zucchini": ["obiad", "kolacja", "przekąska-deser"],
  "en:pumpkins": ["obiad", "kolacja", "przekąska-deser"],
  "en:beetroot": ["obiad", "kolacja", "przekąska-deser"],
  "en:sweet-potatoes": ["obiad", "kolacja", "przekąska-deser"],
  "en:spinachs": ["śniadanie", "obiad", "kolacja"],
  "en:aubergines": ["obiad", "kolacja", "przekąska-deser"],
  "en:garlics": ["obiad", "przekąska-deser"],
  "en:onions": ["obiad", "przekąska-deser"],
  "en:wild-garlic": ["obiad", "kolacja"],
  "en:artichokes": ["obiad"],
  "en:fennel-bulbs": ["obiad"],
  "en:celery-stalk": ["obiad", "kolacja"],
  "en:gherkins-pickled-in-brine": ["obiad", "kolacja", "przekąska-deser"],
  "en:pickled-gherkins": ["kolacja", "przekąska-deser"],
  "en:canned-tomatoes": ["obiad"],
  "en:tomato-purees": ["obiad"],
  "en:chards": ["obiad"],
  "en:kohlrabi": ["obiad", "kolacja"],
  // nabiał
  "en:milks": ["śniadanie", "obiad", "przekąska-deser"],
  "en:condensed-milks": ["przekąska-deser"],
  "en:creams": ["obiad", "przekąska-deser"],
  "en:fermented-creams": ["obiad", "kolacja", "przekąska-deser"],
  "en:butters": ["obiad", "przekąska-deser"],
  "en:plain-yogurts": ["śniadanie", "obiad", "przekąska-deser"],
  "en:greek-style-yogurts": ["śniadanie", "kolacja", "przekąska-deser"],
  "en:kefir": ["śniadanie", "obiad", "przekąska-deser"],
  "en:buttermilks": ["śniadanie", "przekąska-deser"],
  "en:quarks": ["śniadanie", "obiad", "kolacja", "przekąska-deser"],
  "en:cottage-cheeses": ["śniadanie", "kolacja"],
  "en:cream-cheeses": ["śniadanie", "kolacja", "przekąska-deser"],
  "en:mascarpone": ["obiad", "przekąska-deser"],
  "en:ricotta": ["śniadanie", "obiad", "przekąska-deser"],
  "en:mozzarella": ["obiad", "kolacja", "przekąska-deser"],
  "en:feta": ["śniadanie", "obiad", "kolacja", "przekąska-deser"],
  "en:parmigiano-reggiano": ["obiad", "kolacja"],
  "en:goat-cheeses": ["obiad", "kolacja", "przekąska-deser"],
  "en:camemberts": ["kolacja", "przekąska-deser"],
  "en:blue-veined-cheeses": ["obiad", "kolacja"],
  "en:halloumi": ["śniadanie", "obiad", "kolacja"],
  "en:processed-cheeses": ["obiad", "kolacja"],
  "en:cheeses": ["śniadanie", "obiad", "kolacja", "przekąska-deser"],
  "en:skyrs": ["śniadanie", "przekąska-deser"],
  // zboża
  "en:rices": ["obiad", "kolacja", "przekąska-deser"],
  "en:basmati-rices": ["obiad"],
  "en:rices-for-risotto": ["obiad"],
  "en:sushi-rice": ["obiad", "kolacja"],
  "en:millet-groats": ["śniadanie", "obiad", "przekąska-deser"],
  "en:wheat-semolinas": ["śniadanie", "przekąska-deser"],
  "en:quinoa": ["śniadanie", "obiad", "kolacja"],
  "en:corn-semolinas": ["obiad", "przekąska-deser"],
  "en:rolled-oats": ["śniadanie", "przekąska-deser"],
  "en:cornmeal": ["śniadanie", "obiad", "przekąska-deser"],
  "en:pearled-barley": ["obiad"],
  "en:durum-wheat-semolinas-for-couscous": ["obiad", "kolacja"],
  "en:groats": ["obiad"],
  // strączkowe
  "en:chickpeas": ["obiad", "kolacja", "przekąska-deser"],
  "en:dried-peas": ["obiad"],
  "en:black-beans": ["obiad", "kolacja"],
  // makarony
  "en:lasagna-sheets": ["obiad"],
  "en:gnocchi": ["obiad", "kolacja"],
  "en:egg-pastas": ["obiad", "przekąska-deser"],
  "en:rice-vermicelli": ["obiad", "kolacja"],
};

interface GridAnchor {
  anchor: string;
  namePl: string;
  group: string;
  meals: Meal[];
  dishes: number;
}
interface Grid {
  generatedAt: string;
  anchors: GridAnchor[];
  cells: number;
  skipped: { anchor: string; namePl: string; reason: string }[];
}

function loadVocab(): VocabEntry[] {
  return JSON.parse(readFileSync(VOCAB, "utf8"));
}

function buildGrid(): Grid {
  const vocab = loadVocab();
  const counts = new Map<string, number>();
  for (const d of readDishes()) counts.set(d.anchor, (counts.get(d.anchor) ?? 0) + 1);

  const anchors: GridAnchor[] = [];
  const skipped: Grid["skipped"] = [];
  for (const group of ANCHOR_GROUPS) {
    for (const e of vocab.filter((v) => v.group === group && !v.staple)) {
      if (SKIP[e.id]) {
        skipped.push({ anchor: e.id, namePl: e.namePl, reason: SKIP[e.id]! });
        continue;
      }
      const meals = MEAL_OVERRIDES[e.id] ?? DEFAULT_MEALS[group]!;
      anchors.push({ anchor: e.id, namePl: e.namePl, group, meals, dishes: counts.get(e.id) ?? 0 });
    }
  }
  for (const id of [...Object.keys(SKIP), ...Object.keys(MEAL_OVERRIDES)]) {
    if (!vocab.some((v) => v.id === id)) throw new Error(`grid: ${id} nie ma w słowniku`);
  }
  return {
    generatedAt: new Date().toISOString(),
    anchors,
    cells: anchors.reduce((n, a) => n + a.meals.length, 0),
    skipped,
  };
}

function cmdGrid() {
  const grid = buildGrid();
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(GRID, JSON.stringify(grid, null, 2) + "\n");
  const done = grid.anchors.filter((a) => a.dishes > 0).length;
  console.log(
    `${grid.anchors.length} kotwic, ${grid.cells} komórek (≈${grid.cells * 6}–${grid.cells * 10} tytułów), ` +
      `pominięte ${grid.skipped.length}, z daniami ${done} → ${path.relative(process.cwd(), GRID)}`,
  );
}

function cmdNext() {
  const n = Number(process.argv[3] ?? 10);
  const pending = buildGrid().anchors.filter((a) => a.dishes === 0);
  for (const a of pending.slice(0, n)) console.log(`${a.anchor}\t${a.namePl}\t${a.group}\t${a.meals.join(", ")}`);
  console.log(`# pozostało ${pending.length}`);
}

// ---------------------------------------------------------------------------
// Dania
// ---------------------------------------------------------------------------
function readDishes(): Dish[] {
  if (!existsSync(DISHES)) return [];
  return readFileSync(DISHES, "utf8")
    .split("\n")
    .filter((l) => l.trim())
    .map((l, i) => {
      const r = Dish.safeParse(JSON.parse(l));
      if (!r.success) throw new Error(`dishes.jsonl:${i + 1}: ${r.error.issues[0]?.message}`);
      return r.data;
    });
}

function writeDishes(dishes: Dish[]) {
  writeFileSync(DISHES, dishes.map((d) => JSON.stringify(d)).join("\n") + (dishes.length ? "\n" : ""));
}

export function slugify(s: string) {
  return stripDiacritics(s.toLowerCase())
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Słowa, które nie zmieniają dania („domowy”, „szybki”) — pomijane przy porównaniu tytułów. */
const FILLER = new Set([
  "domowy", "domowa", "domowe", "domowej", "domowym", "klasyczny", "klasyczna", "klasyczne", "prosty", "prosta",
  "proste", "szybki", "szybka", "szybkie", "babci", "mamy", "tradycyjny", "tradycyjna", "tradycyjne",
]);

export function normalizeTitle(t: string) {
  return slugify(t)
    .split("-")
    .filter((w) => w && !FILLER.has(w) && w !== "z" && w !== "ze" && w !== "i" && w !== "w" && w !== "na")
    .join(" ");
}

interface RawDish extends Dish {
  diet: "m" | "v" | "w";
}

function parseRaw(text: string, file: string): RawDish[] {
  const out: RawDish[] = [];
  let anchor: string | null = null;
  text.split("\n").forEach((line, i) => {
    const l = line.trim();
    if (!l || l.startsWith("#")) return;
    const where = `${file}:${i + 1}`;
    if (l.startsWith("@")) {
      anchor = l.slice(1).trim();
      return;
    }
    if (!anchor) throw new Error(`${where}: danie przed linią „@ <kotwica>”`);
    const f = l.split("|").map((s) => s.trim());
    if (f.length !== 6) throw new Error(`${where}: oczekiwano 6 pól, jest ${f.length}`);
    const [meal, titlePl, titleEn, cuisine, classic, diet] = f as [string, string, string, string, string, string];
    if (classic !== "0" && classic !== "1") throw new Error(`${where}: classic musi być 0 albo 1`);
    if (diet !== "m" && diet !== "v" && diet !== "w") throw new Error(`${where}: dieta musi być m, v albo w`);
    const r = Dish.safeParse({ id: slugify(titlePl), titlePl, titleEn, anchor, meal, cuisine, classic: classic === "1" });
    if (!r.success) throw new Error(`${where}: ${r.error.issues.map((x) => `${x.path.join(".")}: ${x.message}`).join("; ")}`);
    out.push({ ...r.data, diet });
  });
  return out;
}

function cmdAdd() {
  const file = process.argv[3];
  if (!file) throw new Error("usage: add <plik.txt>");
  const raw = parseRaw(readFileSync(file, "utf8"), file);
  const grid = buildGrid();
  const known = new Map(grid.anchors.map((a) => [a.anchor, a]));
  const existing = readDishes();
  const ids = new Set(existing.map((d) => d.id));
  const titles = new Set(existing.map((d) => normalizeTitle(d.titlePl)));

  // --top-up: uzupełnianie komórek, które po scaleniu spadły poniżej 6 dań — wtedy kotwice z daniami nie są pomijane.
  const topUp = process.argv.includes("--top-up");
  const batchAnchors = new Set(raw.map((d) => d.anchor));
  const skipAnchors = new Set<string>();
  for (const a of batchAnchors) {
    const g = known.get(a);
    if (!g) throw new Error(`${a}: kotwicy nie ma w siatce`);
    if (g.dishes > 0 && !topUp) skipAnchors.add(a);
  }

  const added: Dish[] = [];
  const dup: string[] = [];
  for (const d of raw) {
    if (skipAnchors.has(d.anchor)) continue;
    const g = known.get(d.anchor)!;
    if (!g.meals.includes(d.meal)) throw new Error(`${d.id}: komórki ${d.anchor} × ${d.meal} nie ma w siatce`);
    const nt = normalizeTitle(d.titlePl);
    if (ids.has(d.id) || titles.has(nt)) {
      dup.push(`${d.titlePl} (${d.anchor})`);
      continue;
    }
    ids.add(d.id);
    titles.add(nt);
    const { diet: _diet, ...dish } = d;
    added.push(dish);
  }
  writeDishes([...existing, ...added]);

  mkdirSync(RAW_DIR, { recursive: true });
  copyFileSync(file, path.join(RAW_DIR, path.basename(file)));
  for (const a of skipAnchors) console.log(`pominięto ${a}: kotwica ma już dania`);
  for (const t of dup) console.log(`duplikat tytułu, pominięto: ${t}`);
  console.log(`dodano ${added.length} dań z ${batchAnchors.size - skipAnchors.size} kotwic`);
}

/** Dieta z surowych odpowiedzi (.cache/dishes-raw), po id dania. */
function rawDiet(): Map<string, "m" | "v" | "w"> {
  const out = new Map<string, "m" | "v" | "w">();
  if (!existsSync(RAW_DIR)) return out;
  for (const f of readdirSync(RAW_DIR).sort()) {
    for (const d of parseRaw(readFileSync(path.join(RAW_DIR, f), "utf8"), f)) if (!out.has(d.id)) out.set(d.id, d.diet);
  }
  return out;
}

function cmdDedupe() {
  const dishes = readDishes();
  const seen = new Map<string, Dish>();
  const kept: Dish[] = [];
  for (const d of dishes) {
    const k = normalizeTitle(d.titlePl);
    const first = seen.get(k);
    if (first) {
      console.log(`${d.id} → ${first.id}`);
      continue;
    }
    seen.set(k, d);
    kept.push(d);
  }
  writeDishes(kept);
  console.log(`usunięto ${dishes.length - kept.length}, zostało ${kept.length}`);
}

const Merges = z.array(
  z.object({ anchor: z.string(), keep: z.string(), drop: z.array(z.string()).min(1), reason: z.string() }),
);

function cmdMerge() {
  const merges = Merges.parse(JSON.parse(readFileSync(MERGES, "utf8")));
  const dishes = readDishes();
  const byId = new Map(dishes.map((d) => [d.id, d]));
  const drop = new Set<string>();
  let crossAnchor = 0;
  for (const m of merges) {
    const keep = byId.get(m.keep);
    if (!keep) throw new Error(`merge: brak ${m.keep}`);
    if (keep.anchor !== m.anchor) throw new Error(`merge: ${m.keep} ma kotwicę ${keep.anchor}, nie ${m.anchor}`);
    for (const id of m.drop) {
      const d = byId.get(id);
      if (!d) {
        if (!drop.has(id)) console.log(`merge: ${id} już usunięte`);
        continue;
      }
      // To samo danie bywa pod dwiema kotwicami (fasolka po bretońsku: fasola, pomidory z puszki) —
      // zostaje wersja z `keep`, kotwica usuniętej trafi do przepisu jako zwykły składnik.
      if (d.anchor !== m.anchor) crossAnchor++;
      drop.add(id);
    }
  }
  const kept = dishes.filter((d) => !drop.has(d.id));
  writeDishes(kept);
  console.log(`scalono ${drop.size} dań w ${merges.length} grupach (${crossAnchor} spod innej kotwicy), zostało ${kept.length}`);
}

// ---------------------------------------------------------------------------
// Statystyki
// ---------------------------------------------------------------------------
function pct(n: number, total: number) {
  return total ? `${((100 * n) / total).toFixed(1)}%` : "—";
}

function table(head: string[], rows: (string | number)[][]) {
  return [`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");
}

function countBy<T>(xs: T[], key: (x: T) => string) {
  const m = new Map<string, number>();
  for (const x of xs) m.set(key(x), (m.get(key(x)) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

function cmdStats() {
  const dishes = readDishes();
  const grid = buildGrid();
  const diet = rawDiet();
  const total = dishes.length;
  const n = { m: 0, v: 0, w: 0, unknown: 0 };
  for (const d of dishes) n[diet.get(d.id) ?? "unknown"]++;
  const vegetarian = n.v + n.w;

  const polish = dishes.filter((d) => d.cuisine === "polska" || d.cuisine === "domowa").length;
  const byAnchor = grid.anchors
    .map((a) => ({ ...a, n: dishes.filter((d) => d.anchor === a.anchor).length }))
    .sort((a, b) => a.n - b.n || a.anchor.localeCompare(b.anchor));
  const cellCounts = new Map<string, number>();
  for (const d of dishes) cellCounts.set(`${d.anchor}|${d.meal}`, (cellCounts.get(`${d.anchor}|${d.meal}`) ?? 0) + 1);
  const thinCells = grid.anchors
    .flatMap((a) => a.meals.map((m) => ({ a, m, n: cellCounts.get(`${a.anchor}|${m}`) ?? 0 })))
    .filter((c) => c.n < 6)
    .sort((x, y) => x.n - y.n);

  const md = `# Lista dań — statystyki

Wygenerowane przez \`npm run dishes:stats\` z \`data/dishes.jsonl\`. Siatka i ograniczenia: sekcja 5 \`recipe_module/recipe-dataset.md\`.

**${total} dań**, ${grid.anchors.length} kotwic, ${grid.cells} komórek (śr. ${(total / grid.cells).toFixed(1)} dania na komórkę). Klasyki (\`classic: true\`): ${dishes.filter((d) => d.classic).length} (${pct(dishes.filter((d) => d.classic).length, total)}).

## Posiłki

${table(["posiłek", "dania", "udział"], MEALS.map((m) => [m, dishes.filter((d) => d.meal === m).length, pct(dishes.filter((d) => d.meal === m).length, total)]))}

## Kuchnie

Polska i domowa razem: **${polish} (${pct(polish, total)})**, cel ok. 50%.

${table(["kuchnia", "dania", "udział"], countBy(dishes, (d) => d.cuisine).map(([k, v]) => [k, v, pct(v, total)]))}

## Dieta (szacunek z tytułów)

Oznaczenie nadane przy pisaniu tytułu (\`m\`/\`v\`/\`w\` w \`.cache/dishes-raw/\`), nie wyliczone ze składników. Prawdziwą dietę wylicza krok 3 ze składników przepisu; tytuły typu „Pierogi ruskie” mogą w przepisie dostać np. skwarki.

${table(["", "dania", "udział", "cel"], [
    ["wegetariańskie (z wegańskimi)", vegetarian, pct(vegetarian, total), "ok. 30%"],
    ["w tym wegańskie", n.w, pct(n.w, total), "ok. 10%"],
    ["z mięsem lub rybą", n.m, pct(n.m, total), ""],
    ...(n.unknown ? [["bez oznaczenia", n.unknown, pct(n.unknown, total), ""]] : []),
  ])}

## Grupy kotwic

${table(["grupa", "kotwice", "dania"], ANCHOR_GROUPS.map((g) => [g, grid.anchors.filter((a) => a.group === g).length, dishes.filter((d) => grid.anchors.find((a) => a.anchor === d.anchor)?.group === g).length]))}

## Kotwice z najmniejszą liczbą dań

${table(["kotwica", "nazwa", "posiłki w siatce", "dania"], byAnchor.slice(0, 20).map((a) => [`\`${a.anchor}\``, a.namePl, a.meals.join(", "), a.n]))}

## Komórki poniżej 6 dań

${thinCells.length ? table(["kotwica", "posiłek", "dania"], thinCells.map((c) => [`${c.a.namePl} (\`${c.a.anchor}\`)`, c.m, c.n])) : "Brak."}

## Pominięte kotwice

${table(["kotwica", "nazwa", "powód"], grid.skipped.map((s) => [`\`${s.anchor}\``, s.namePl, s.reason]))}
`;
  mkdirSync(NOTES_DIR, { recursive: true });
  writeFileSync(STATS, md);
  console.log(`${total} dań → ${path.relative(process.cwd(), STATS)}`);
}

// ---------------------------------------------------------------------------
const cmd = process.argv[2];
const commands: Record<string, () => void> = {
  grid: cmdGrid,
  next: cmdNext,
  add: cmdAdd,
  dedupe: cmdDedupe,
  merge: cmdMerge,
  stats: cmdStats,
};
if (!cmd || !commands[cmd]) {
  console.error(`usage: tsx src/03-dishes.ts <${Object.keys(commands).join("|")}>`);
  process.exit(2);
}
try {
  commands[cmd]!();
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
