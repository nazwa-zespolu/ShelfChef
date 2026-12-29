/**
 * Pełne generowanie przepisów przez Claude Code w abonamencie (sekcja 11 poradnika, wariant A).
 *
 *   npm run generate -- --batches 3 --spread   próba: 3 porcje z różnych miejsc listy dań
 *   npm run generate                           wszystko, co zostało
 *   opcje: --size 40  --parallel 3  --model opus  --effort medium
 *
 * Porcja: napisanie → walidacja i poprawki → recenzja w osobnym uruchomieniu → dopisanie do data/recipes.jsonl.
 * Model nie ma narzędzi: dostaje tekst i oddaje wiersze JSON, a pliki zapisuje tylko ten skrypt.
 * Każdy etap porcji zostaje w .cache/generate/<porcja>/, więc po przerwaniu wystarczy uruchomić to samo jeszcze raz.
 * Po trafieniu w limit abonamentu ponawia co 10 minut, aż limit się odnowi.
 * Uwagi recenzenta trafiają do data/recipe-reviews.jsonl i na stronę z `npm run preview`.
 */
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { CACHE_DIR, DATA_DIR, ROOT } from "./common.js";

const WORK = path.join(CACHE_DIR, "generate");
const RECIPES = path.join(DATA_DIR, "recipes.jsonl");
const REVIEWS = path.join(DATA_DIR, "recipe-reviews.jsonl");
const USAGE = path.join(WORK, "usage.jsonl");
const MAX_REPAIRS = 3;
const CALL_TIMEOUT_MS = 30 * 60_000;

const { values: opt } = parseArgs({
  options: {
    batches: { type: "string" },
    size: { type: "string", default: "40" },
    parallel: { type: "string", default: "3" },
    spread: { type: "boolean", default: false },
    model: { type: "string", default: "opus" },
    effort: { type: "string", default: "medium" },
  },
});
const positive = (flag: string, value: string) => {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) throw new Error(`--${flag}: oczekiwana liczba całkowita od 1, jest „${value}”`);
  return n;
};
const SIZE = positive("size", opt.size!);
const PARALLEL = positive("parallel", opt.parallel!);
const LIMIT = opt.batches ? positive("batches", opt.batches) : Infinity;

interface Dish { id: string }
type Line = { dishId: string; skip?: string } & Record<string, unknown>;
interface ReviewLine { dishId: string; note: string; recipe: Line | null }
interface Review { dishId: string; status: "poprawiony" | "do sprawdzenia"; note: string }

const readLines = <T>(file: string): T[] =>
  existsSync(file) ? readFileSync(file, "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l) as T) : [];
const toLines = (items: unknown[]) => items.map((x) => `${JSON.stringify(x)}\n`).join("");

/** Wiersze JSON z odpowiedzi; tekst dookoła, blok kodu i ucięty ostatni wiersz są pomijane. */
function parseAnswer(text: string): Record<string, unknown>[] {
  return text.split("\n").flatMap((l) => {
    const s = l.trim();
    if (!s.startsWith("{")) return [];
    try {
      return [JSON.parse(s) as Record<string, unknown>];
    } catch {
      return [];
    }
  });
}

/** Zatrzymuje całość: brak logowania, limit nieodnowiony mimo czekania itp. */
class StopError extends Error {}
let stopped = false;

function run(command: string, args: string[], input: string, env = process.env): Promise<{ code: number | null; out: string; err: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: WORK, env, timeout: CALL_TIMEOUT_MS });
    let out = "", err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, out, err }));
    child.stdin.on("error", () => {}); // proces mógł się skończyć przed odczytaniem wejścia; kod wyjścia to pokaże
    child.stdin.end(input);
  });
}

// Bez klucza API (żeby nie naliczać opłat poza abonamentem) i bez zmiennych sesji, z której uruchomiono skrypt.
const childEnv: NodeJS.ProcessEnv = { ...process.env, CLAUDE_CODE_MAX_OUTPUT_TOKENS: "64000" };
for (const key of Object.keys(childEnv))
  if (/^(ANTHROPIC_|CLAUDECODE$|CLAUDE_CODE_|CLAUDE_PID$|CLAUDE_EFFORT$)/.test(key) && key !== "CLAUDE_CODE_MAX_OUTPUT_TOKENS") delete childEnv[key];

/** Limit abonamentu albo chwilowa awaria serwera: warto poczekać i spróbować jeszcze raz. */
const LIMIT_HIT = /limit|resets|\b429\b/i;
const TEMPORARY = /overloaded|timed? ?out|connection|network|ECONN|ENOTFOUND|EAI_AGAIN|fetch failed|\b5\d\d\b/i;
const WAIT_MINUTES = Number(process.env.GENERATE_WAIT_MINUTES ?? 10);
const MAX_WAIT_HOURS = 14;

async function ask(batch: string, stage: string, systemFile: string, message: string): Promise<string> {
  const giveUp = Date.now() + MAX_WAIT_HOURS * 3_600_000;
  for (;;) {
    try {
      return await askOnce(batch, stage, systemFile, message);
    } catch (e) {
      const text = (e as Error).message;
      const limit = LIMIT_HIT.test(text);
      if (!(e instanceof StopError) || stopped || Date.now() > giveUp || !(limit || TEMPORARY.test(text))) throw e;
      const minutes = limit ? WAIT_MINUTES : WAIT_MINUTES / 5;
      say(batch, `czekam ${minutes} min i ponawiam (${text.slice(0, 160)})`);
      await new Promise((r) => setTimeout(r, minutes * 60_000));
    }
  }
}

async function askOnce(batch: string, stage: string, systemFile: string, message: string): Promise<string> {
  const args = ["-p", "--restricted", "--tools", "", "--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence",
    "--system-prompt-file", systemFile, "--model", opt.model!, "--effort", opt.effort!, "--output-format", "json"];
  const started = Date.now();
  const { code, out, err } = await run("claude", args, message, childEnv);
  let answer: { is_error?: boolean; result?: string; usage?: Record<string, unknown>; total_cost_usd?: number };
  try {
    answer = JSON.parse(out);
  } catch {
    throw new StopError(`${stage}: claude zakończył się kodem ${code}: ${(err || out).slice(0, 400)}`);
  }
  if (answer.is_error || code !== 0) throw new StopError(`${stage}: ${(answer.result || err).slice(0, 400)}`);
  appendFileSync(USAGE, toLines([{ batch, stage, seconds: Math.round((Date.now() - started) / 1000), usage: answer.usage, cost: answer.total_cost_usd }]));
  return answer.result ?? "";
}

/** Błędy walidatora według dania; dania bez wiersza dostają własny błąd. */
async function validate(dir: string, dishes: Dish[], lines: Line[]): Promise<Map<string, string[]>> {
  const file = path.join(dir, "check.jsonl");
  writeFileSync(file, toLines(lines));
  const { code, out, err } = await run(process.execPath, [
    path.join(ROOT, "node_modules/tsx/dist/cli.mjs"), path.join(ROOT, "src/05-validate.ts"),
    "--recipes", file, "--dishes", path.join(dir, "dishes.jsonl"), "--report", path.join(dir, "report.md"),
  ], "");
  if (code !== 0 && !out.includes("BŁĄD")) throw new Error(`walidator nie zadziałał: ${err.slice(0, 600)}`);
  const errors = new Map<string, string[]>();
  for (const l of out.split("\n")) {
    const m = /^BŁĄD\s+(\S+): (.*)$/.exec(l);
    if (m) errors.set(m[1]!, [...(errors.get(m[1]!) ?? []), m[2]!]);
  }
  for (const d of dishes) if (!lines.some((l) => l.dishId === d.id)) errors.set(d.id, ["brak przepisu w odpowiedzi"]);
  return errors;
}

const say = (batch: string, text: string) => console.log(`${new Date().toTimeString().slice(0, 8)} ${batch}: ${text}`);

async function runBatch(batch: string, authorFile: string, reviewerFile: string) {
  const dir = path.join(WORK, batch);
  const dishes = readLines<Dish>(path.join(dir, "dishes.jsonl"));
  const wanted = new Set(dishes.map((d) => d.id));
  const reviews: Review[] = [];
  const stats = { firstPassErrors: 0, repairs: 0 };

  // 1. Napisanie
  const draftFile = path.join(dir, "draft.jsonl");
  if (!existsSync(draftFile)) {
    const answer = await ask(batch, "pisanie", authorFile,
      `Napisz przepisy na wszystkie dania poniżej: ${dishes.length}, po jednym wierszu JSON na danie, w tej samej kolejności i bez żadnego innego tekstu. Dania są od siebie niezależne, ale nie powtarzaj tego samego przepisu pod różnymi tytułami.\n\n${toLines(dishes)}`);
    writeFileSync(path.join(dir, "draft.raw.txt"), answer);
    writeFileSync(draftFile, toLines(parseAnswer(answer).filter((l) => wanted.has(String(l.dishId)))));
  }
  const byId = new Map(readLines<Line>(draftFile).map((l) => [l.dishId, l]));
  const current = () => dishes.flatMap((d) => byId.get(d.id) ?? []);

  // 2. Walidacja i poprawki
  const validFile = path.join(dir, "valid.jsonl");
  if (!existsSync(validFile)) {
    let errors = await validate(dir, dishes, current());
    stats.firstPassErrors = errors.size;
    for (let round = 1; errors.size && round <= MAX_REPAIRS; round++) {
      stats.repairs++;
      const list = dishes.filter((d) => errors.has(d.id)).map((d) =>
        [`Danie: ${JSON.stringify(d)}`, `Obecny przepis: ${byId.has(d.id) ? JSON.stringify(byId.get(d.id)) : "brak"}`, `Błędy: ${errors.get(d.id)!.join("; ")}`].join("\n"));
      const answer = await ask(batch, `poprawki ${round}`, authorFile,
        `Program sprawdzający odrzucił przepisy poniżej. „Składnik spoza listy” znaczy, że słowo w kroku jest nazwą składnika, którego nie ma na liście: dopisz składnik, jeśli jest używany, albo użyj innego słowa. Popraw tylko to, co wskazują błędy. Oddaj całe poprawione przepisy, po jednym wierszu JSON, bez innego tekstu.\n\n${list.join("\n\n")}`);
      for (const l of parseAnswer(answer) as Line[]) if (errors.has(l.dishId)) byId.set(l.dishId, l);
      errors = await validate(dir, dishes, current());
    }
    // Czego nie udało się poprawić, zostaje bez przepisu i wróci w kolejnym uruchomieniu.
    for (const [id, list] of errors) {
      byId.delete(id);
      say(batch, `odrzucony ${id}: ${list.join("; ")}`);
    }
    writeFileSync(validFile, toLines(current()));
    writeFileSync(path.join(dir, "stats.json"), JSON.stringify(stats));
  } else {
    byId.clear();
    for (const l of readLines<Line>(validFile)) byId.set(l.dishId, l);
  }

  // 3. Recenzja
  const answerFile = path.join(dir, "review.raw.txt");
  const recipes = current().filter((l) => !l.skip);
  if (recipes.length && !existsSync(answerFile)) {
    const answer = await ask(batch, "recenzja", reviewerFile, `Sprawdź przepisy: ${recipes.length}. Przed każdym jest opis dania (titleEn mówi, o które danie chodzi).\n\n${recipes.map((r) => `Danie: ${JSON.stringify(dishes.find((d) => d.id === r.dishId))}\nPrzepis: ${JSON.stringify(r)}`).join("\n\n")}`);
    if (!parseAnswer(answer).length) throw new Error("recenzja: odpowiedź bez wierszy JSON");
    writeFileSync(answerFile, answer);
  }
  const found = (existsSync(answerFile) ? parseAnswer(readFileSync(answerFile, "utf8")) : []).filter(
    (r) => typeof r.dishId === "string" && typeof r.note === "string" && recipes.some((l) => l.dishId === r.dishId)) as unknown as ReviewLine[];
  for (const r of found) {
    const original = byId.get(r.dishId)!;
    let status: Review["status"] = "do sprawdzenia";
    let note = r.note;
    if (r.recipe) {
      byId.set(r.dishId, r.recipe);
      const errors = (await validate(dir, dishes, current())).get(r.dishId);
      if (errors || r.recipe.dishId !== r.dishId) {
        byId.set(r.dishId, original);
        note += ` (poprawka recenzenta odrzucona przez walidator: ${errors?.join("; ") ?? "złe dishId"})`;
      } else status = "poprawiony";
    }
    reviews.push({ dishId: r.dishId, status, note });
  }

  // 4. Dopisanie; bez await w środku, więc porcje się nie przeplatają
  const have = new Set(readLines<Line>(RECIPES).map((l) => l.dishId));
  const fresh = current().filter((l) => !have.has(l.dishId));
  appendFileSync(RECIPES, toLines(fresh));
  appendFileSync(REVIEWS, toLines(reviews));
  writeFileSync(path.join(dir, "done"), "");
  const fixed = reviews.filter((r) => r.status === "poprawiony").length;
  say(batch, `gotowe: ${fresh.length}/${dishes.length} (${fresh.filter((l) => l.skip).length} pominiętych), za pierwszym razem z błędami ${stats.firstPassErrors}, recenzent poprawił ${fixed}, do sprawdzenia ${reviews.length - fixed}`);
}

async function main() {
  mkdirSync(WORK, { recursive: true });
  const tsx = path.join(ROOT, "node_modules/tsx/dist/cli.mjs");
  const author = await run(process.execPath, [tsx, path.join(ROOT, "src/prompt.ts")], "");
  if (author.code !== 0) throw new Error(author.err);
  const authorFile = path.join(WORK, "author.md");
  const reviewerFile = path.join(WORK, "reviewer.md");
  writeFileSync(authorFile, author.out);
  writeFileSync(reviewerFile, readFileSync(path.join(ROOT, "prompts/review.md"), "utf8").replace("{{AUTHOR}}", () => author.out));

  // Najpierw niedokończone porcje, potem nowe z dań, których nikt jeszcze nie ma.
  const taken = new Set(readLines<Line>(RECIPES).map((l) => l.dishId));
  const names = readdirSync(WORK, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  const queue = names.filter((n) => existsSync(path.join(WORK, n, "dishes.jsonl")) && !existsSync(path.join(WORK, n, "done")));
  for (const n of queue) for (const d of readLines<Dish>(path.join(WORK, n, "dishes.jsonl"))) taken.add(d.id);
  const rest = readLines<Dish>(path.join(DATA_DIR, "dishes.jsonl")).filter((d) => !taken.has(d.id));
  const chunks = Array.from({ length: Math.ceil(rest.length / SIZE) }, (_, i) => rest.slice(i * SIZE, (i + 1) * SIZE));
  const room = Math.min(chunks.length, Math.max(0, LIMIT - queue.length));
  const chosen = opt.spread ? Array.from({ length: room }, (_, i) => chunks[Math.floor(((i + 0.5) * chunks.length) / room)]!) : chunks.slice(0, room);
  let number = Math.max(0, ...names.map(Number).filter(Number.isInteger));
  for (const dishes of chosen) {
    const batch = String(++number).padStart(3, "0");
    mkdirSync(path.join(WORK, batch));
    writeFileSync(path.join(WORK, batch, "dishes.jsonl"), toLines(dishes));
    queue.push(batch);
  }
  const todo = queue.slice(0, LIMIT);
  console.log(`${todo.length} porcji, po ${PARALLEL} naraz, model ${opt.model}, effort ${opt.effort}. Dań bez przepisu: ${rest.length}.`);

  let failed = 0;
  const worker = async () => {
    for (let batch = todo.shift(); batch && !stopped; batch = todo.shift()) {
      try {
        say(batch, "start");
        await runBatch(batch, authorFile, reviewerFile);
      } catch (e) {
        failed++;
        say(batch, `przerwana: ${(e as Error).message}`);
        if (e instanceof StopError) stopped = true;
      }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  if (failed) {
    console.log("Niedokończone porcje wznowi to samo polecenie. Limit abonamentu skrypt przeczekuje sam.");
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
