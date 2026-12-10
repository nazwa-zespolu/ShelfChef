/**
 * Uproszczona kaskada rozpoznawania z sekcji 15 (warstwa 3–4): tagi, nazwa, połączenie.
 * Służy potokowi do pomiaru pokrycia słownika; aplikacja ma własną implementację.
 * Bez trygramów (tolerancji literówek) i bez formsOther — patrz notes/vocabulary-coverage.md.
 */
import { ancestors, descendants, normalizeFreeTag, stripDiacritics, type Taxonomy } from "./common.js";

export interface Entry {
  id: string;
  namePl: string;
  formsPl: string[];
  offTags: string[];
  freeTags?: string[];
  withinTags?: string[];
  excludeTags: string[];
  excludeWords: string[];
  group: string;
}

export interface Ambiguous {
  node: string;
  generalEntry: string | null;
  entries: string[];
}

export type Outcome =
  | { kind: "entry"; id: string; via: string }
  | { kind: "general"; id: string; via: string }
  | { kind: "ambiguous"; candidates: string[]; via: string }
  | { kind: "none"; via: string };

const NOISE = new Set(["premium", "extra", "bio", "keto", "pgi", "igp", "dop", "pdo", "świeży", "świeża", "świeże", "p.g.i."]);

export function normalizeName(name: string): string[] {
  return name
    .toLowerCase()
    .normalize("NFC")
    .replace(/\d+([.,]\d+)?\s*(%|g|kg|ml|l|szt)(?=\s|$)/g, " ")
    .split(/[\s\-/,;()]+/)
    .map((w) => w.replace(/^[.:!?"]+|[.:!?"]+$/g, ""))
    .filter((w) => w && !NOISE.has(w) && !/^\d+$/.test(w));
}

export class Matcher {
  private memoA = new Map<string, Set<string>>();
  private memoD = new Map<string, Set<string>>();
  private formIndex = new Map<string, string>();
  private byId: Map<string, Entry>;
  private ambiguous: Map<string, Ambiguous>;
  private maxPhrase = 1;

  constructor(private entries: Entry[], private tax: Taxonomy, ambiguous: Ambiguous[]) {
    this.byId = new Map(entries.map((e) => [e.id, e]));
    this.ambiguous = new Map(ambiguous.map((a) => [a.node, a]));
    for (const e of entries)
      for (const f of e.formsPl) {
        this.formIndex.set(f, e.id);
        this.maxPhrase = Math.max(this.maxPhrase, f.split(" ").length);
      }
  }

  private anc(t: string) {
    return ancestors(this.tax, t, this.memoA);
  }
  private desc(t: string) {
    return descendants(this.tax, t, this.memoD);
  }

  /**
   * Tagi produktu: z taksonomii, uzupełnione o przodków (tak przychodzą z API OFF),
   * oraz tagi spoza taksonomii po normalizacji (do porównania z freeTags).
   */
  expandTags(tags: string[]) {
    const known = tags.filter((t) => this.tax[t]);
    const free = new Set(tags.filter((t) => !this.tax[t]).map(normalizeFreeTag));
    return { known, all: new Set(known.flatMap((t) => [t, ...this.anc(t)])), free };
  }

  byTags(tags: string[]): Outcome {
    const { known, all, free } = this.expandTags(tags);
    // Wolny tag (np. „ko:고추장”) jest bardziej szczegółowy niż cokolwiek z taksonomii.
    const byFree = this.entries.filter((e) => e.freeTags?.some((f) => free.has(f)) && !e.excludeTags.some((x) => all.has(x)));
    if (byFree.length === 1) return { kind: "entry", id: byFree[0]!.id, via: `free tag ${byFree[0]!.freeTags!.find((f) => free.has(f))}` };
    if (byFree.length > 1) return { kind: "ambiguous", candidates: byFree.map((e) => e.id), via: "several free-tag entries" };
    if (!known.length) return { kind: "none", via: "no taxonomy tags" };
    let cands = this.entries.filter((e) => e.offTags.some((t) => all.has(t)) && !e.excludeTags.some((x) => all.has(x)));
    // Najbardziej szczegółowe: odrzuć pozycje, których offTag jest przodkiem offTagu innej kandydatki.
    cands = cands.filter(
      (a) => !cands.some((b) => b !== a && b.offTags.some((tb) => a.offTags.some((ta) => this.anc(tb).has(ta)))),
    );
    // Pozycja ogólna na węźle niejednoznacznym przegrywa z kandydatką szczegółową, jeśli taka jest.
    if (cands.length === 1) {
      const c = cands[0]!;
      const leaf = known.filter((t) => !known.some((u) => u !== t && this.anc(u).has(t)));
      const general = leaf.some((t) => this.ambiguous.get(t)?.generalEntry === c.id);
      return general ? { kind: "general", id: c.id, via: `tag ${c.offTags.find((t) => all.has(t))} (ambiguous node, general entry)` } : { kind: "entry", id: c.id, via: `tag ${c.offTags.find((t) => all.has(t))}` };
    }
    if (cands.length > 1) return { kind: "ambiguous", candidates: cands.map((c) => c.id), via: "several entries" };
    const leafAmb = known.find((t) => this.ambiguous.has(t));
    if (leafAmb) {
      const open = this.ambiguous.get(leafAmb)!.entries.filter((id) => !this.byId.get(id)!.excludeTags.some((x) => all.has(x)));
      if (!open.length) return { kind: "none", via: `ambiguous node ${leafAmb}, all entries excluded by excludeTags` };
      return { kind: "ambiguous", candidates: open, via: `ambiguous node ${leafAmb}` };
    }
    const excluded = this.entries.filter((e) => e.offTags.some((t) => all.has(t)));
    if (excluded.length) return { kind: "none", via: `excluded by excludeTags (${excluded.map((e) => e.namePl).join(", ")})` };
    return { kind: "none", via: "tags outside vocabulary" };
  }

  /** Dopasowanie nazwy (15.2): najdłuższe frazy, excludeWords, rzeczownik główny (pierwsze trafienie). */
  byName(name: string): { outcome: Outcome; hits: { id: string; form: string; pos: number }[]; vetoed: string[] } {
    const words = normalizeName(name);
    const hits: { id: string; form: string; pos: number }[] = [];
    for (let i = 0; i < words.length; ) {
      let matched = 0;
      for (let n = Math.min(this.maxPhrase, words.length - i); n >= 1; n--) {
        const phrase = words.slice(i, i + n).join(" ");
        const id = this.formIndex.get(phrase) ?? this.formIndex.get(stripDiacritics(phrase));
        if (id) {
          hits.push({ id, form: phrase, pos: i });
          matched = n;
          break;
        }
      }
      i += matched || 1;
    }
    const vetoed = [...new Set(hits.map((h) => h.id))].filter((id) => this.vetoes(name, id));
    const ok = hits.filter((h) => !vetoed.includes(h.id));
    if (!ok.length) return { outcome: { kind: "none", via: hits.length ? "all name hits vetoed by excludeWords" : "no form matched" }, hits, vetoed };
    const head = ok[0]!;
    return { outcome: { kind: "entry", id: head.id, via: `name "${head.form}"` }, hits, vetoed };
  }

  /** Czy nazwa zawiera którekolwiek excludeWords pozycji (słowo lub fraza, początek słowa). */
  vetoes(name: string, id: string) {
    const text = ` ${normalizeName(name).join(" ")} `;
    return this.byId.get(id)!.excludeWords.some((w) => text.includes(` ${w}`));
  }

  /** Czy pozycja leży „pod” węzłem: jej offTag jest potomkiem, przodkiem albo ma wspólnego potomka z węzłem. */
  compatible(entryId: string, nodes: string[]) {
    const e = this.byId.get(entryId)!;
    return [...e.offTags, ...(e.withinTags ?? [])].some((t) =>
      nodes.some((n) => {
        if (t === n || this.anc(t).has(n) || this.anc(n).has(t)) return true;
        const dn = this.desc(n);
        for (const d of this.desc(t)) if (dn.has(d)) return true;
        return false;
      }),
    );
  }

  /** Łączenie tagów i nazwy (tabela z 15.5). */
  combined(name: string, tags: string[]): Outcome {
    const t = this.byTags(tags);
    const n = this.byName(name);
    const { known, all } = this.expandTags(tags);
    // Pozycja z nazwy też podlega excludeTags (np. „polędwica z kurczaka” z en:prepared-meats).
    const nameOk = n.hits.filter((h) => !n.vetoed.includes(h.id) && !this.byId.get(h.id)!.excludeTags.some((x) => all.has(x)));
    const nameId = nameOk[0]?.id ?? null;

    if (t.kind === "entry" || t.kind === "general") {
      if (this.vetoes(name, t.id)) {
        if (nameId) return { kind: "entry", id: nameId, via: `tags gave ${t.id} but name vetoes it; name → ${nameId}` };
        return { kind: "none", via: `tags gave ${t.id} but name vetoes it — ask` };
      }
      if (t.kind === "entry") return t;
    }
    if (t.kind === "general" || t.kind === "ambiguous") {
      if (nameId && this.compatible(nameId, known)) return { kind: "entry", id: nameId, via: `tags end on ambiguous node; name → ${nameId}` };
      if (t.kind === "general") return t;
      return { kind: "ambiguous", candidates: t.candidates, via: `${t.via}; name ${nameId ? `→ ${nameId} (other branch)` : "silent"}` };
    }
    // Brak dopasowania tagami.
    if (known.length && nameId && !this.compatible(nameId, known))
      return { kind: "none", via: `tags outside vocabulary; name → ${nameId} conflicts with tags — ask` };
    if (nameId) return { kind: "entry", id: nameId, via: `${known.length ? "tags silent" : "no tags"}; name "${nameOk[0]?.form}" (less certain)` };
    return { kind: "none", via: `${t.via}; ${n.outcome.via}` };
  }
}
