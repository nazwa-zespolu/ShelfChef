/**
 * Strona do przeglądania i oceniania przepisów, jeden plik HTML bez sieci.
 *
 *   npm run preview                        → .cache/przepisy.html
 *   npm run preview -- inny-plik.jsonl
 *
 * Oceny i uwagi zapisuje przeglądarka (localStorage). Zostają po ponownym wygenerowaniu strony,
 * a przepis zmieniony po ocenie dostaje oznaczenie.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { CACHE_DIR, DATA_DIR } from "./common.js";
import { DIET_FLAGS, Recipe, vocabulary, type DietFlag, type Tri } from "./recipe-schema.js";

const input = process.argv[2] ? path.resolve(process.argv[2]) : path.join(DATA_DIR, "recipes.jsonl");
const OUT = path.join(CACHE_DIR, "przepisy.html");
const LABEL: Record<DietFlag, string> = { vegetarian: "wegetariańskie", vegan: "wegańskie", glutenFree: "bez glutenu", lactoseFree: "bez laktozy" };

interface Dish { id: string; meal: string; cuisine: string; classic: boolean; anchor: string }
const lines = (file: string) => readFileSync(file, "utf8").split("\n").filter((l) => l.trim());
const dishes = new Map(lines(path.join(DATA_DIR, "dishes.jsonl")).map((l) => JSON.parse(l) as Dish).map((d) => [d.id, d]));
const byId = new Map(vocabulary.map((e) => [e.id, e]));
const name = (id: string) => byId.get(id)?.namePl ?? id;

function diet(ids: string[], flag: DietFlag): Tri {
  const values = ids.map((id) => byId.get(id)!.diet[flag]);
  if (values.includes(false)) return false;
  return values.every((v) => v === true) ? true : "maybe";
}

interface Review { dishId: string; status: string; note: string }
const reviewsFile = path.join(DATA_DIR, "recipe-reviews.jsonl");
const reviews = new Map((existsSync(reviewsFile) ? lines(reviewsFile) : []).map((l) => JSON.parse(l) as Review).map((r) => [r.dishId, r]));

let skipped = 0;
const recipes = lines(input).flatMap((line, n) => {
  const raw = JSON.parse(line) as { skip?: string };
  if (raw.skip) {
    skipped++;
    return [];
  }
  const parsed = Recipe.safeParse(raw);
  if (!parsed.success) throw new Error(`wiersz ${n + 1}: przepis niezgodny ze schematem, uruchom npm run validate`);
  const r = parsed.data;
  const dish = dishes.get(r.dishId);
  const all = r.ingredients.map((i) => i.id);
  const required = r.ingredients.filter((i) => i.required).map((i) => i.id);
  return [{
    id: r.dishId, title: r.title, servings: r.servings, time: r.timeMin, advance: r.advanceHours, difficulty: r.difficulty, steps: r.steps,
    meal: dish?.meal ?? "", cuisine: dish?.cuisine ?? "", classic: dish?.classic ?? false,
    reviewer: reviews.get(r.dishId) ?? null,
    hash: createHash("sha1").update(line).digest("hex").slice(0, 10),
    ingredients: r.ingredients.map((i) => ({
      name: name(i.id), qty: i.qty, unit: i.unit, required: i.required, note: i.note, subs: i.substitutes.map(name),
      staple: byId.get(i.id)!.staple, main: i.id === dish?.anchor,
    })),
    diet: DIET_FLAGS.map((f) => {
      const value = diet(required, f);
      return { label: LABEL[f], value, optionalChanges: value !== diet(all, f) };
    }),
  }];
});

const html = String.raw`<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Przegląd przepisów</title>
<style>
:root { color-scheme: light dark; --bg: light-dark(#f6f7f4, #171a17); --card: light-dark(#fff, #20241f); --text: light-dark(#1f2620, #e8ece6);
  --muted: light-dark(#5c665d, #a3ada3); --line: light-dark(#dde2da, #363d35); --accent: light-dark(#2f6b3f, #86c994); --on-accent: light-dark(#fff, #142017);
  --bad: light-dark(#a63a22, #f0997f); --warn-bg: light-dark(#fff2d6, #40351d); }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--text); font: 16px/1.5 system-ui, sans-serif; display: grid; grid-template-columns: 330px 1fr; height: 100vh; }
button, select, input, textarea { font: inherit; color: inherit; background: var(--card); border: 1px solid var(--line); border-radius: 6px; padding: 6px 10px; }
button { cursor: pointer; } button:hover { border-color: var(--accent); }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
aside { border-right: 1px solid var(--line); display: flex; flex-direction: column; min-height: 0; }
.tools { padding: 14px; display: grid; gap: 8px; border-bottom: 1px solid var(--line); }
.tools h1 { font-size: 18px; margin: 0; } .tools input, .tools select { width: 100%; }
.row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
#progress, .muted { color: var(--muted); font-size: 14px; }
#list { overflow: auto; flex: 1; }
#list button { display: grid; grid-template-columns: 20px 1fr; width: 100%; text-align: left; border: 0; border-bottom: 1px solid var(--line); border-radius: 0; background: none; padding: 9px 14px; }
#list button[aria-current=true] { background: var(--card); box-shadow: inset 4px 0 var(--accent); }
#list small { color: var(--muted); display: block; }
.ok { color: var(--accent); } .fix { color: var(--bad); }
main { overflow: auto; padding: 28px 36px 60px; }
article { max-width: 1020px; margin: auto; }
h2 { font-size: 30px; line-height: 1.2; margin: 0 0 6px; text-wrap: balance; } h3 { font-size: 17px; margin: 0 0 10px; }
.facts { display: flex; flex-wrap: wrap; gap: 4px 22px; margin: 12px 0; }
.notice { background: var(--warn-bg); border-radius: 6px; padding: 8px 12px; margin: 10px 0; }
.columns { display: grid; grid-template-columns: minmax(280px, 5fr) 7fr; gap: 24px; margin-top: 18px; }
.box { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 18px 20px; align-self: start; }
.ing { display: grid; grid-template-columns: 92px 1fr; gap: 10px; padding: 6px 0; border-top: 1px solid var(--line); }
.ing b { font-variant-numeric: tabular-nums; } .ing small { color: var(--muted); display: block; line-height: 1.35; }
.box h3 + .ing { border-top: 0; } .ing + h3 { margin-top: 18px; }
ol { margin: 0; padding-left: 24px; } li { padding: 0 0 14px 6px; } li::marker { font-weight: 700; color: var(--accent); }
.review { margin-top: 24px; } .review textarea { width: 100%; min-height: 76px; margin: 10px 0; resize: vertical; }
.buttons { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.buttons button[aria-pressed=true] { background: var(--accent); color: var(--on-accent); border-color: var(--accent); }
@media (max-width: 860px) { body { display: block; height: auto; } #list { max-height: 34vh; } main { padding: 20px 16px 50px; } .columns { grid-template-columns: 1fr; } }
</style>
</head>
<body>
<aside>
  <div class="tools">
    <h1>Przegląd przepisów</h1>
    <div id="progress"></div>
    <input id="search" type="search" placeholder="Szukaj tytułu lub składnika" aria-label="Szukaj tytułu lub składnika">
    <div class="row">
      <select id="meal" aria-label="Posiłek"><option value="">Każdy posiłek</option></select>
      <select id="status" aria-label="Ocena"><option value="">Każda ocena</option><option value="none">Nieocenione</option><option value="ok">Dobre</option><option value="fix">Do poprawy</option></select>
    </div>
    <select id="reviewer" aria-label="Uwagi recenzenta"><option value="">Z uwagami recenzenta i bez</option><option value="do sprawdzenia">Recenzent ma wątpliwości</option><option value="poprawiony">Poprawione przez recenzenta</option><option value="none">Bez uwag recenzenta</option></select>
    <button id="copy">Kopiuj oceny i uwagi</button>
  </div>
  <nav id="list" aria-label="Przepisy"></nav>
</aside>
<main id="main"></main>
<script id="data" type="application/json">__DATA__</script>
<script>
const recipes = JSON.parse(document.getElementById("data").textContent);
const KEY = "shelfchef-recipe-reviews";
const $ = (id) => document.getElementById(id);
let reviews = {};
try { reviews = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
let current = recipes[0] && recipes[0].id;

function el(tag, props, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== ""));
  return node;
}
const review = (r) => reviews[r.id] || {};
function save(r, change) {
  const next = { ...review(r), ...change, hash: r.hash };
  if (!next.status && !next.note) delete reviews[r.id]; else reviews[r.id] = next;
  try { localStorage.setItem(KEY, JSON.stringify(reviews)); }
  catch { alert("Przeglądarka nie pozwala zapisać ocen. Skopiuj je przed zamknięciem strony."); }
}
function minutes(m) {
  const h = Math.floor(m / 60);
  return h ? h + " godz." + (m % 60 ? " " + (m % 60) + " min" : "") : m + " min";
}
const FRACTIONS = { 0.25: "¼", 0.5: "½", 0.75: "¾", 1.5: "1½", 2.5: "2½" };
const PLURAL = { "łyżka": ["łyżki", "łyżek"], "łyżeczka": ["łyżeczki", "łyżeczek"], "szczypta": ["szczypty", "szczypt"] };
function amount(i) {
  if (i.qty === null) return "–";
  const qty = FRACTIONS[i.qty] || String(i.qty).replace(".", ",");
  let unit = i.unit || "";
  if (PLURAL[unit] && i.qty !== 1) unit = !Number.isInteger(i.qty) || i.qty < 5 ? PLURAL[unit][0] : PLURAL[unit][1];
  return qty + " " + unit;
}
function visible() {
  const q = $("search").value.trim().toLowerCase(), meal = $("meal").value, status = $("status").value, reviewer = $("reviewer").value;
  return recipes.filter((r) => (!meal || r.meal === meal) && (!status || (review(r).status || "none") === status)
    && (!reviewer || (r.reviewer ? r.reviewer.status : "none") === reviewer)
    && (!q || r.title.toLowerCase().includes(q) || r.ingredients.some((i) => i.name.includes(q))));
}
function renderList() {
  const shown = visible();
  $("list").replaceChildren(...shown.map((r) => {
    const s = review(r).status;
    const b = el("button", { onclick: () => open(r.id) },
      el("span", { className: s || "", textContent: s === "ok" ? "✓" : s === "fix" ? "✗" : "", title: s === "ok" ? "Dobry" : s === "fix" ? "Do poprawy" : "" }),
      el("span", {}, r.title, el("small", { textContent: [r.meal, minutes(r.time), r.difficulty].join(" · ") })));
    b.setAttribute("aria-current", r.id === current);
    return b;
  }));
  if (!shown.length) $("list").append(el("p", { className: "muted", style: "padding:14px", textContent: "Brak przepisów dla tych filtrów." }));
  const count = (s) => recipes.filter((r) => review(r).status === s).length;
  $("progress").textContent = "Ocenione " + (count("ok") + count("fix")) + " z " + recipes.length + " · dobre: " + count("ok") + " · do poprawy: " + count("fix");
}
function ingredient(i) {
  return el("div", { className: "ing" }, el("b", { textContent: amount(i) }),
    el("div", {}, i.main ? el("strong", { textContent: i.name }) : i.name, i.note ? ", " + i.note : "",
      i.subs.length ? el("small", { textContent: "zamiast tego: " + i.subs.join(", ") }) : null));
}
function renderRecipe() {
  const r = recipes.find((x) => x.id === current);
  if (!r) { $("main").replaceChildren(); return; }
  const need = r.ingredients.filter((i) => i.required), extra = r.ingredients.filter((i) => !i.required);
  const rev = review(r);
  const diets = r.diet.map((d) => d.label + ": " + (d.value === "maybe" ? "zależy od produktu" : d.value ? "tak" : "nie") + (d.optionalChanges ? " (dodatek to zmienia)" : ""));
  const pick = (value, label) => {
    const b = el("button", { textContent: label, onclick: () => { save(r, { status: review(r).status === value ? "" : value }); renderList(); renderRecipe(); } });
    b.setAttribute("aria-pressed", rev.status === value);
    return b;
  };
  $("main").replaceChildren(el("article", {},
    el("h2", { textContent: r.title }),
    el("div", { className: "muted", textContent: [r.meal, "kuchnia " + r.cuisine, r.classic ? "klasyk" : "", r.id].filter(Boolean).join(" · ") }),
    el("div", { className: "facts" }, el("span", {}, "Czas: ", el("b", { textContent: minutes(r.time) })), el("span", {}, "Porcje: ", el("b", { textContent: r.servings })),
      el("span", {}, "Trudność: ", el("b", { textContent: r.difficulty })),
      el("span", {}, "Składniki spoza podstawowych: ", el("b", { textContent: r.ingredients.filter((i) => !i.staple).length }))),
    r.advance ? el("div", { className: "notice", textContent: "Trzeba zacząć ok. " + r.advance + " godz. wcześniej. Nie wlicza się to w czas." }) : null,
    r.reviewer ? el("div", { className: "notice", textContent: (r.reviewer.status === "poprawiony" ? "Poprawione przez recenzenta: " : "Do sprawdzenia: ") + r.reviewer.note }) : null,
    el("div", { className: "muted", textContent: diets.join(" · ") }),
    el("div", { className: "columns" },
      el("section", { className: "box" }, el("h3", { textContent: "Składniki" }), ...need.map(ingredient),
        extra.length ? el("h3", { textContent: "Opcjonalnie" }) : null, ...extra.map(ingredient)),
      el("section", { className: "box" }, el("h3", { textContent: "Przygotowanie" }), el("ol", {}, ...r.steps.map((s) => el("li", { textContent: s }))))),
    el("section", { className: "box review" }, el("h3", { textContent: "Twoja ocena" }),
      rev.hash && rev.hash !== r.hash ? el("div", { className: "notice", textContent: "Przepis zmienił się od Twojej oceny." }) : null,
      el("div", { className: "buttons" }, pick("ok", "✓ Dobry"), pick("fix", "✗ Do poprawy")),
      el("textarea", { value: rev.note || "", placeholder: "Co jest nie tak? Np. za dużo mąki, zły czas, dziwny krok 3", ariaLabel: "Uwagi", oninput: (e) => save(r, { note: e.target.value }) }),
      el("div", { className: "buttons" }, el("button", { textContent: "← Poprzedni", onclick: () => move(-1) }), el("button", { textContent: "Następny →", onclick: () => move(1) }),
        el("span", { className: "muted", textContent: "Klawisze: ← → przepis, D dobry, P do poprawy" })))));
}
function open(id) {
  current = id;
  history.replaceState(null, "", "#" + id);
  renderList(); renderRecipe();
  $("main").scrollTop = 0;
  const active = document.querySelector("#list [aria-current=true]");
  if (active) active.scrollIntoView({ block: "nearest" });
}
function move(step) {
  const shown = visible(), at = shown.findIndex((r) => r.id === current);
  // Oceniony przepis mógł zniknąć z filtra „nieocenione”: szukaj sąsiada według pełnej listy.
  const all = recipes.findIndex((r) => r.id === current);
  const next = at >= 0 ? shown[at + step] : step > 0 ? shown.find((r) => recipes.indexOf(r) > all) : shown.filter((r) => recipes.indexOf(r) < all).pop();
  if (next) open(next.id);
}
function report() {
  const done = recipes.filter((r) => reviews[r.id]);
  const line = (r) => "- " + r.id + (review(r).note ? ": " + review(r).note.trim().replace(/\s*\n\s*/g, " / ") : "");
  const part = (title, list) => list.length ? [title, ...list.map(line), ""] : [];
  return ["Oceny przepisów (" + done.length + " z " + recipes.length + ")", "", ...part("Do poprawy:", done.filter((r) => review(r).status === "fix")),
    ...part("Dobre:", done.filter((r) => review(r).status === "ok")), ...part("Tylko uwaga:", done.filter((r) => !review(r).status))].join("\n");
}
$("copy").onclick = async () => {
  const text = report();
  try { await navigator.clipboard.writeText(text); $("copy").textContent = "Skopiowano"; setTimeout(() => { $("copy").textContent = "Kopiuj oceny i uwagi"; }, 1500); }
  catch { prompt("Skopiuj tekst:", text); }
};
for (const m of [...new Set(recipes.map((r) => r.meal))]) $("meal").append(el("option", { value: m, textContent: m }));
for (const id of ["search", "meal", "status", "reviewer"]) $(id).oninput = renderList;
addEventListener("keydown", (e) => {
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
  const r = recipes.find((x) => x.id === current), key = e.key.toLowerCase();
  if (e.key === "ArrowRight") move(1);
  else if (e.key === "ArrowLeft") move(-1);
  else if (r && (key === "d" || key === "p")) { save(r, { status: key === "d" ? "ok" : "fix" }); renderList(); renderRecipe(); }
});
const wanted = decodeURIComponent(location.hash.slice(1));
if (recipes.some((r) => r.id === wanted)) current = wanted;
renderList(); renderRecipe();
</script>
</body>
</html>
`;

mkdirSync(CACHE_DIR, { recursive: true });
writeFileSync(OUT, html.replace("__DATA__", () => JSON.stringify(recipes).replaceAll("<", "\\u003c")));
console.log(`${recipes.length} przepisów (${skipped} pominiętych) → ${pathToFileURL(OUT).href}`);
