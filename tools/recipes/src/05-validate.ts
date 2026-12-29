/**
 * Walidacja przepisów (sekcja 7 poradnika recipe-dataset.md, warstwa automatyczna).
 *
 *   npm run validate
 *   npm run validate -- --recipes inna.jsonl --dishes data/dishes.jsonl --report .cache/raport.md
 *
 * Błąd = przepis nie przechodzi (kod wyjścia 1). Ostrzeżenie = do obejrzenia przez człowieka.
 * Flagi diety są liczone ze słownika i trafiają tylko do raportu.
 * Część raportu od znacznika MANUAL_MARK w dół jest pisana ręcznie i zostaje przy ponownym uruchomieniu.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ROOT } from "./common.js";
import { DIET_FLAGS, Recipe, Skip, vocabulary, type DietFlag, type Tri } from "./recipe-schema.js";

const MIN_INGREDIENTS = 3;
const MAX_INGREDIENTS = 12;
/** Nie wliczają się do limitu 12 składników. */
const UNCOUNTED = new Set(["en:salts", "en:peppers", "en:waters", "en:vegetable-oils", "en:olive-oils"]);
const MAX_NON_STAPLE = 8;
const MIN_STEPS = 2;
const TIME_RANGE = [5, 360] as const;
const JACCARD_LIMIT = 0.8;
const MANUAL_MARK = "<!-- poniżej: część ręczna, npm run validate jej nie nadpisuje -->";

interface Dish {
  id: string;
  titlePl: string;
  anchor: string;
  meal: string;
}
interface Finding {
  recipe: string;
  rule: string;
  message: string;
}

const byId = new Map(vocabulary.map((e) => [e.id, e]));
const name = (id: string) => byId.get(id)?.namePl ?? id;

// ---------------------------------------------------------------------------
// Nazwy składników w krokach
// ---------------------------------------------------------------------------
const formIndex = new Map<string, string>();
for (const e of vocabulary)
  for (const f of [e.namePl, ...e.synonymsPl, ...e.formsPl]) {
    const key = f.toLowerCase().normalize("NFC");
    if (!formIndex.has(key)) formIndex.set(key, e.id);
  }
const maxPhrase = Math.max(...[...formIndex.keys()].map((f) => f.split(" ").length));

/**
 * Wszystkie nazwy ze słownika w tekście. Wygrywa najdłuższa fraza („natka pietruszki” to nie pietruszka),
 * a fraza nie przechodzi przez znak interpunkcyjny.
 */
function findNames(text: string): { id: string; form: string }[] {
  const hits: { id: string; form: string }[] = [];
  for (const clause of text.toLowerCase().normalize("NFC").split(/[^\p{L}\p{N}\s-]+/u)) {
    const words = clause.split(/[\s-]+/).filter(Boolean);
    for (let i = 0; i < words.length; ) {
      let step = 1;
      for (let n = Math.min(maxPhrase, words.length - i); n >= 1; n--) {
        const form = words.slice(i, i + n).join(" ");
        const id = formIndex.get(form);
        if (id) {
          hits.push({ id, form });
          step = n;
          break;
        }
      }
      i += step;
    }
  }
  return hits;
}

/** Nazwa ogólna („ser”) może w krokach zastąpić szczegółową z listy (mozzarella), ale nie odwrotnie. */
const covers = (mentioned: string, listed: string) =>
  mentioned === listed || (byId.get(mentioned)?.broaderThan ?? []).includes(listed);

// ---------------------------------------------------------------------------
// Dieta i podobieństwo
// ---------------------------------------------------------------------------
function diet(ids: string[]): Record<DietFlag, Tri> {
  const flag = (f: DietFlag): Tri => {
    const values = ids.map((id) => byId.get(id)!.diet[f]);
    if (values.includes(false)) return false;
    return values.every((v) => v === true) ? true : "maybe";
  };
  return Object.fromEntries(DIET_FLAGS.map((f) => [f, flag(f)])) as Record<DietFlag, Tri>;
}

const requiredIds = (r: Recipe) => r.ingredients.filter((i) => i.required).map((i) => i.id);

function jaccard(a: Set<string>, b: Set<string>) {
  const common = [...a].filter((x) => b.has(x)).length;
  const union = a.size + b.size - common;
  return union ? common / union : 0;
}

// ---------------------------------------------------------------------------
// Reguły jednego przepisu
// ---------------------------------------------------------------------------
function checkRecipe(r: Recipe, dish: Dish | undefined): { errors: Finding[]; warnings: Finding[] } {
  const errors: Finding[] = [];
  const warnings: Finding[] = [];
  const error = (rule: string, message: string) => errors.push({ recipe: r.dishId, rule, message });
  const warn = (rule: string, message: string) => warnings.push({ recipe: r.dishId, rule, message });
  const ids = r.ingredients.map((i) => i.id);

  const counted = ids.filter((id) => !UNCOUNTED.has(id)).length;
  if (ids.length < MIN_INGREDIENTS || counted > MAX_INGREDIENTS)
    error("liczba składników", `${ids.length} (${counted} bez soli, pieprzu, wody i oleju), dozwolone ${MIN_INGREDIENTS}–${MAX_INGREDIENTS}`);
  for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) !== i))) error("powtórzony składnik", name(id));
  if (r.steps.length < MIN_STEPS) error("liczba kroków", `${r.steps.length}, minimum ${MIN_STEPS}`);
  if (r.timeMin < TIME_RANGE[0] || r.timeMin > TIME_RANGE[1]) error("timeMin", `${r.timeMin}, zakres ${TIME_RANGE.join("–")}`);

  if (!dish) error("danie", "dishId nie występuje na liście dań");
  else {
    if (!requiredIds(r).includes(dish.anchor))
      error("kotwica", `${name(dish.anchor)} ${ids.includes(dish.anchor) ? "jest opcjonalna" : "nie jest na liście składników"}`);
    if (r.title !== dish.titlePl) warn("tytuł", `„${r.title}” zamiast „${dish.titlePl}”`);
  }

  if (r.advanceHours === null && /dzień wcześniej|na noc|przez noc/i.test(r.steps.join(" "))) error("advanceHours", "kroki każą zacząć dzień wcześniej, a pole jest puste");

  const mentioned = new Set<string>();
  r.steps.forEach((step, n) => {
    for (const { id, form } of findNames(step)) {
      mentioned.add(id);
      if (!ids.some((x) => covers(id, x))) error("składnik spoza listy", `krok ${n + 1}: „${form}” → ${name(id)}`);
    }
  });
  // „Posól”, „osolona woda” to też użycie soli, choć nie ma w nich jej nazwy.
  if (/(^|[^\p{L}])((po|do|o)s[óo]l|osolon|posolon)/iu.test(r.steps.join(" "))) mentioned.add("en:salts");
  for (const id of ids) if (![...mentioned].some((m) => covers(m, id))) warn("składnik nienazwany w krokach", name(id));

  const nonStaple = requiredIds(r).filter((id) => !byId.get(id)!.staple).length;
  if (nonStaple > MAX_NON_STAPLE) error("wymagane składniki spoza podstawowych", `${nonStaple}, limit ${MAX_NON_STAPLE}`);
  for (const i of r.ingredients) {
    if (i.unit !== null && i.qty === null) warn("ilość", `${name(i.id)}: jednostka bez ilości`);
    if (i.unit === null && i.qty !== null) warn("ilość", `${name(i.id)}: ilość bez jednostki`);
    for (const s of i.substitutes) if (ids.includes(s)) warn("zamiennik", `${name(s)} zastępuje ${name(i.id)}, a jest już na liście`);
  }
  return { errors, warnings };
}

// ---------------------------------------------------------------------------
// Całość
// ---------------------------------------------------------------------------
function arg(flag: string, fallback: string) {
  const i = process.argv.indexOf(flag);
  if (i < 0) return path.join(ROOT, fallback);
  const value = process.argv[i + 1];
  if (!value) throw new Error(`${flag} wymaga ścieżki`);
  return path.resolve(value);
}

const lines = (file: string) => readFileSync(file, "utf8").split("\n").filter((l) => l.trim());

function main() {
  const recipesFile = arg("--recipes", "data/recipes.jsonl");
  const dishesFile = arg("--dishes", "data/dishes.jsonl");
  const reportFile = arg("--report", "notes/recipes-validation.md");

  const dishes = new Map(lines(dishesFile).map((l) => JSON.parse(l) as Dish).map((d) => [d.id, d]));
  const errors: Finding[] = [];
  const warnings: Finding[] = [];
  const recipes: Recipe[] = [];
  const skips: Skip[] = [];
  const seen = new Set<string>();
  const total = lines(recipesFile).length;

  lines(recipesFile).forEach((line, n) => {
    let raw: unknown;
    try {
      raw = JSON.parse(line);
    } catch (e) {
      errors.push({ recipe: `wiersz ${n + 1}`, rule: "schemat", message: `niepoprawny JSON: ${(e as Error).message}` });
      return;
    }
    const rawId = (raw as { dishId?: unknown } | null)?.dishId;
    const label = typeof rawId === "string" ? rawId : `wiersz ${n + 1}`;
    if (typeof rawId === "string") {
      if (seen.has(rawId)) errors.push({ recipe: label, rule: "powtórzone danie", message: `drugi raz w wierszu ${n + 1}` });
      seen.add(rawId);
    }
    if (raw && typeof raw === "object" && "skip" in raw) {
      const skip = Skip.safeParse(raw);
      if (!skip.success) for (const i of skip.error.issues) errors.push({ recipe: label, rule: "schemat", message: `${i.path.join(".")}: ${i.message}` });
      else if (!dishes.has(skip.data.dishId)) errors.push({ recipe: label, rule: "danie", message: "dishId nie występuje na liście dań" });
      else skips.push(skip.data);
      return;
    }
    const parsed = Recipe.safeParse(raw);
    if (!parsed.success) {
      for (const i of parsed.error.issues) errors.push({ recipe: label, rule: "schemat", message: `${i.path.join(".")}: ${i.message}` });
      return;
    }
    recipes.push(parsed.data);
    const result = checkRecipe(parsed.data, dishes.get(parsed.data.dishId));
    errors.push(...result.errors);
    warnings.push(...result.warnings);
  });
  const missing = [...dishes.keys()].filter((id) => !seen.has(id));

  // Jaccard na wymaganych składnikach (z podstawowymi, tak jak w sekcji 7).
  const sets = recipes.map((r) => new Set(requiredIds(r)));
  const pairs: { a: Recipe; b: Recipe; score: number; sameMeal: boolean }[] = [];
  recipes.forEach((a, i) => {
    for (let j = i + 1; j < recipes.length; j++) {
      const b = recipes[j]!;
      const meal = dishes.get(a.dishId)?.meal;
      pairs.push({ a, b, score: jaccard(sets[i]!, sets[j]!), sameMeal: meal !== undefined && meal === dishes.get(b.dishId)?.meal });
    }
  });
  pairs.sort((x, y) => y.score - x.score);
  for (const p of pairs.filter((x) => x.score >= JACCARD_LIMIT)) {
    // Te same składniki to często różne dania (muffiny i placuszki dyniowe), więc rozstrzyga człowiek.
    warnings.push({ recipe: p.a.dishId, rule: "możliwy duplikat (Jaccard)", message: `${p.score.toFixed(2)} z ${p.b.dishId}${p.sameMeal ? ", ten sam posiłek" : ""}` });
  }

  // Raport
  const failed = new Set(errors.map((e) => e.recipe)).size;
  const count = (list: Finding[]) => {
    const rules = new Map<string, Set<string>>();
    for (const f of list) rules.set(f.rule, (rules.get(f.rule) ?? new Set()).add(f.recipe));
    return [...rules].map(([rule, set]) => `| ${rule} | ${list.filter((f) => f.rule === rule).length} | ${set.size} |`);
  };
  const section = (title: string, list: Finding[]) => [
    `## ${title}`,
    "",
    ...(list.length
      ? ["| reguła | zgłoszenia | przepisy |", "| --- | --- | --- |", ...count(list), "", "| przepis | reguła | szczegóły |", "| --- | --- | --- |",
         ...list.map((f) => `| \`${f.recipe}\` | ${f.rule} | ${f.message.replaceAll("|", "\\|")} |`)]
      : ["Brak."]),
    "",
  ];
  const mark = (v: Tri) => (v === "maybe" ? "sprawdź" : v ? "tak" : "nie");
  const diets = recipes.map((r) => ({ r, req: diet(requiredIds(r)), all: diet(r.ingredients.map((i) => i.id)) }));
  const LABEL: Record<DietFlag, string> = { vegetarian: "wegetariańskie", vegan: "wegańskie", glutenFree: "bez glutenu", lactoseFree: "bez laktozy" };
  const rel = (f: string) => path.relative(ROOT, f);

  const generated = [
    "# Walidacja przepisów",
    "",
    `Wygenerowane przez \`npm run validate\` z \`${rel(recipesFile)}\`. Reguły: sekcja 7 \`recipe_module/recipe-dataset.md\`.`,
    "",
    `**Przepisy: ${total - skips.length}, bez błędów: ${total - skips.length - failed}, z błędami: ${failed}.** Pominięte dania: ${skips.length}. Ostrzeżenia: ${warnings.length}. Dania bez przepisu: ${missing.length}${missing.length && missing.length <= 20 ? ` (${missing.join(", ")})` : ""}.`,
    "",
    ...section("Błędy", errors),
    ...section("Ostrzeżenia", warnings),
    "## Pominięte dania",
    "",
    ...(skips.length ? skips.map((s) => `- \`${s.dishId}\`: ${s.skip}`) : ["Brak."]),
    "",
    "## Najbardziej podobne pary",
    "",
    `Indeks Jaccarda na składnikach wymaganych. Pary od progu ${JACCARD_LIMIT} są w ostrzeżeniach.`,
    "",
    "| para | Jaccard | ten sam posiłek |",
    "| --- | --- | --- |",
    ...pairs.slice(0, 5).map((p) => `| \`${p.a.dishId}\` / \`${p.b.dishId}\` | ${p.score.toFixed(2)} | ${p.sameMeal ? "tak" : "nie"} |`),
    "",
    "## Flagi diety",
    "",
    "Liczone ze słownika, tylko ze składników wymaganych. „Sprawdź” to `maybe` (zależy od produktu). Gwiazdka: składnik opcjonalny z listy zmienia wynik.",
    "",
    "| flaga | tak | sprawdź | nie |",
    "| --- | --- | --- | --- |",
    ...DIET_FLAGS.map((f) => `| ${LABEL[f]} | ${([true, "maybe", false] as Tri[]).map((v) => diets.filter((d) => d.req[f] === v).length).join(" | ")} |`),
    "",
    `| przepis | ${DIET_FLAGS.map((f) => LABEL[f]).join(" | ")} |`,
    `| --- |${" --- |".repeat(DIET_FLAGS.length)}`,
    ...diets.map((d) => `| \`${d.r.dishId}\` | ${DIET_FLAGS.map((f) => mark(d.req[f]) + (d.req[f] === d.all[f] ? "" : "*")).join(" | ")} |`),
    "",
  ].join("\n");

  const previous = existsSync(reportFile) ? readFileSync(reportFile, "utf8") : "";
  const at = previous.indexOf(MANUAL_MARK);
  writeFileSync(reportFile, `${generated}\n${at < 0 ? `${MANUAL_MARK}\n` : previous.slice(at)}`);

  for (const f of errors) console.log(`BŁĄD  ${f.recipe}: ${f.rule} — ${f.message}`);
  console.log(`${total - skips.length} przepisów, ${skips.length} pominiętych, ${failed} z błędami, ${warnings.length} ostrzeżeń, ${missing.length} dań bez przepisu → ${rel(reportFile)}`);
  if (errors.length) process.exitCode = 1;
}

main();
