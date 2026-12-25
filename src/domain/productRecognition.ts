/**
 * Recognises which vocabulary entries a scanned product is, from its Open Food Facts
 * tags and name (recipe_module/recipe-dataset.md, sections 15.1-15.8). Pure and offline:
 * the data bundle is passed in, and the same input always gives the same result.
 *
 * A wrong answer is worse than a question, so conflicting signals return `ask`.
 */

/** Shape of assets/data/recognition.json, built by `npm run build:recognition` in tools/recipes. */
export interface RecognitionData {
  /** Every OFF category tag; `parents[i]` holds the indexes of the parents of `tags[i]`. */
  tags: string[];
  parents: number[][];
  entries: RecognitionEntry[];
  /** Tags too general to pick an entry; `general` is the entry to use when the name is silent. */
  ambiguous: {node: string; general: string | null; entries: string[]}[];
  /** Ingredient tags that do not suggest processed meat or fish (meat, fish, salt, water). */
  plainIngredients: string[];
}

export interface RecognitionEntry {
  id: string;
  namePl: string;
  forms: string[];
  offTags: string[];
  freeTags?: string[];
  withinTags?: string[];
  excludeTags: string[];
  excludeWords: string[];
  confirmOnScan?: boolean;
}

export interface RecognitionInput {
  /** `product_name_pl` when known, otherwise the product name. */
  name: string;
  /** Unfiltered `categories_tags`. */
  categoriesTags: readonly string[];
  ingredientsTags?: readonly string[];
  additivesTags?: readonly string[];
}

/** Suggested answer to "raw or processed?" for meat and fish (15.8). */
export type RawConfirmation = 'default-raw' | 'default-processed' | 'no-default';

export type RecognitionResult =
  | {
      kind: 'match';
      vocabularyId: string;
      source: 'tags' | 'name';
      /** Set only for entries the user must confirm. */
      confirm?: RawConfirmation;
    }
  /** The user has to choose; `suggestions` go to the top of the list and may be empty. */
  | {kind: 'ask'; suggestions: string[]}
  /** Nothing suggests a vocabulary entry. */
  | {kind: 'none'};

const MAX_SUGGESTIONS = 3;

const NAME_NOISE = new Set([
  'premium', 'extra', 'bio', 'keto', 'pgi', 'igp', 'dop', 'pdo', 'świeży', 'świeża', 'świeże', 'p.g.i.',
]);

const PROCESSED_TAGS = [
  'en:prepared-meats', 'en:meat-preparations', 'en:sausages', 'en:hams', 'en:smoked-fishes', 'en:canned-foods',
];
const PROCESSED_NAME = /wedzon|parow|kielbas|szynk|pieczon|gotowan|w sosie|marynowan|pasztet/;
const FISH_NAME = /ryb|dorsz|losos|pstrag|morszczuk|mintaj|makrel|sledz|tunczyk|karp|sandacz|tilapi|dorad/;
const CURING_ADDITIVES = ['en:e250', 'en:e251', 'en:e252'];
const PHOSPHATES = ['en:e450', 'en:e451', 'en:e452'];
const MAX_EXTRA_INGREDIENTS = 2;

const DIACRITICS: Record<string, string> = {
  ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z',
};

function stripDiacritics(text: string): string {
  return text.replace(/[ąćęłńóśźż]/g, letter => DIACRITICS[letter]);
}

/** `en:Gochujang paste` -> `gochujang-paste`; must match normalizeFreeTag in tools/recipes. */
function normalizeFreeTag(tag: string): string {
  return stripDiacritics(tag.replace(/^[a-z]{2}:/i, '').toLowerCase())
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .normalize('NFC')
    .replace(/[\s_'’.]+/g, '-')
    .replace(/[^\p{Ll}\p{Lo}0-9-]/gu, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function nameWords(name: string): string[] {
  return name
    .toLowerCase()
    .normalize('NFC')
    .replace(/\d+([.,]\d+)?\s*(%|g|kg|ml|l|szt)(?=\s|$)/g, ' ')
    .split(/[\s\-/,;()]+/)
    .map(word => word.replace(/^[.:!?"]+|[.:!?"]+$/g, ''))
    .filter(word => word && !NAME_NOISE.has(word) && !/^\d+$/.test(word));
}

type TagOutcome =
  | {kind: 'entry'; entry: RecognitionEntry}
  | {kind: 'general'; entry: RecognitionEntry}
  | {kind: 'ambiguous'; candidates: string[]}
  | {kind: 'none'};

export type ProductRecognizer = (input: RecognitionInput) => RecognitionResult;

/** Builds the lookup tables once; keep the returned function and reuse it. */
export function createProductRecognizer(data: RecognitionData): ProductRecognizer {
  const tagIndex = new Map(data.tags.map((tag, i) => [tag, i]));
  const byId = new Map(data.entries.map(entry => [entry.id, entry]));
  const ambiguous = new Map(data.ambiguous.map(node => [node.node, node]));
  const plainIngredients = new Set(data.plainIngredients);
  const forms = new Map<string, RecognitionEntry>();
  let longestForm = 1;
  for (const entry of data.entries) {
    for (const form of entry.forms) {
      forms.set(form, entry);
      longestForm = Math.max(longestForm, form.split(' ').length);
    }
  }

  const ancestorCache = new Map<string, Set<string>>();
  /** All transitive parents, without the tag itself. */
  function ancestors(tag: string): Set<string> {
    const cached = ancestorCache.get(tag);
    if (cached) {
      return cached;
    }
    const found = new Set<string>();
    const start = tagIndex.get(tag);
    const queue = start === undefined ? [] : [...data.parents[start]];
    while (queue.length) {
      const i = queue.pop()!;
      if (!found.has(data.tags[i])) {
        found.add(data.tags[i]);
        queue.push(...data.parents[i]);
      }
    }
    ancestorCache.set(tag, found);
    return found;
  }

  const isExcludedByTags = (entry: RecognitionEntry, all: ReadonlySet<string>) =>
    entry.excludeTags.some(tag => all.has(tag));

  function matchTags(known: string[], all: ReadonlySet<string>, free: ReadonlySet<string>): TagOutcome {
    // A tag outside the taxonomy that an entry claims is more specific than any taxonomy tag.
    const byFreeTag = data.entries.filter(
      entry => entry.freeTags?.some(tag => free.has(tag)) && !isExcludedByTags(entry, all),
    );
    if (byFreeTag.length === 1) {
      return {kind: 'entry', entry: byFreeTag[0]};
    }
    if (byFreeTag.length > 1) {
      return {kind: 'ambiguous', candidates: byFreeTag.map(entry => entry.id)};
    }

    const matching = data.entries.filter(
      entry => entry.offTags.some(tag => all.has(tag)) && !isExcludedByTags(entry, all),
    );
    const mostSpecific = matching.filter(
      a => !matching.some(
        b => b !== a && b.offTags.some(tagB => a.offTags.some(tagA => ancestors(tagB).has(tagA))),
      ),
    );
    if (mostSpecific.length > 1) {
      return {kind: 'ambiguous', candidates: mostSpecific.map(entry => entry.id)};
    }
    if (mostSpecific.length === 1) {
      const entry = mostSpecific[0];
      const leaves = known.filter(tag => !known.some(other => other !== tag && ancestors(other).has(tag)));
      const isGeneral = leaves.some(tag => ambiguous.get(tag)?.general === entry.id);
      return {kind: isGeneral ? 'general' : 'entry', entry};
    }

    const node = known.map(tag => ambiguous.get(tag)).find(found => found !== undefined);
    const open = node?.entries.filter(id => !isExcludedByTags(byId.get(id)!, all)) ?? [];
    return open.length ? {kind: 'ambiguous', candidates: open} : {kind: 'none'};
  }

  /** Entries named in the product name, in order of appearance; the longest phrase wins. */
  function matchName(words: string[]): RecognitionEntry[] {
    const found: RecognitionEntry[] = [];
    for (let i = 0; i < words.length; ) {
      let length = Math.min(longestForm, words.length - i);
      let entry: RecognitionEntry | undefined;
      for (; length >= 1; length--) {
        const phrase = words.slice(i, i + length).join(' ');
        entry = forms.get(phrase) ?? forms.get(stripDiacritics(phrase));
        if (entry) {
          found.push(entry);
          break;
        }
      }
      i += entry ? length : 1;
    }
    return found;
  }

  /** Whether the entry lies in the same branch as any of the product's tags. */
  function isCompatible(entry: RecognitionEntry, known: string[]): boolean {
    const own = [...entry.offTags, ...(entry.withinTags ?? [])];
    return own.some(tag =>
      known.some(node => tag === node || ancestors(tag).has(node) || ancestors(node).has(tag)),
    );
  }

  function confirmation(input: RecognitionInput, words: string[], all: ReadonlySet<string>): RawConfirmation {
    const name = stripDiacritics(words.join(' '));
    const additives = input.additivesTags ?? [];
    const ingredients = input.ingredientsTags ?? [];
    if (
      PROCESSED_TAGS.some(tag => all.has(tag)) ||
      PROCESSED_NAME.test(name) ||
      (name.includes('poledwic') && !FISH_NAME.test(name)) ||
      CURING_ADDITIVES.some(tag => additives.includes(tag))
    ) {
      return 'default-processed';
    }
    // The list repeats every ingredient with its ancestors, so this count is too high rather
    // than too low. That is why it only removes the default answer instead of choosing one.
    const extra = ingredients.filter(tag => !plainIngredients.has(tag)).length;
    if (PHOSPHATES.some(tag => additives.includes(tag)) || extra > MAX_EXTRA_INGREDIENTS) {
      return 'no-default';
    }
    if (name.includes('surow')) {
      return 'default-raw';
    }
    return all.size || ingredients.length ? 'default-raw' : 'no-default';
  }

  return input => {
    const known = input.categoriesTags.filter(tag => tagIndex.has(tag));
    const all = new Set(known.flatMap(tag => [tag, ...ancestors(tag)]));
    const free = new Set(input.categoriesTags.filter(tag => !tagIndex.has(tag)).map(normalizeFreeTag));
    const words = nameWords(input.name);
    const text = ` ${words.join(' ')} `;
    const isVetoedByName = (entry: RecognitionEntry) =>
      entry.excludeWords.some(word => text.includes(` ${word}`));

    const match = (entry: RecognitionEntry, source: 'tags' | 'name'): RecognitionResult => ({
      kind: 'match',
      vocabularyId: entry.id,
      source,
      ...(entry.confirmOnScan ? {confirm: confirmation(input, words, all)} : {}),
    });

    const byTags = matchTags(known, all, free);
    // The first recognised noun says what the product is ("parówki z piersi kurczaka").
    const named = matchName(words).find(entry => !isVetoedByName(entry) && !isExcludedByTags(entry, all));

    if (byTags.kind === 'entry' || byTags.kind === 'general') {
      if (isVetoedByName(byTags.entry)) {
        return named ? match(named, 'name') : {kind: 'ask', suggestions: []};
      }
      if (byTags.kind === 'entry') {
        return match(byTags.entry, 'tags');
      }
    }
    if (byTags.kind === 'general' || byTags.kind === 'ambiguous') {
      if (named && isCompatible(named, known)) {
        return match(named, 'name');
      }
      if (byTags.kind === 'general') {
        return match(byTags.entry, 'tags');
      }
      // A broad node lists dozens of entries, which is no help as a suggestion.
      const candidates = byTags.candidates.length <= MAX_SUGGESTIONS ? byTags.candidates : [];
      return {kind: 'ask', suggestions: [...(named ? [named.id] : []), ...candidates].slice(0, MAX_SUGGESTIONS)};
    }
    if (named) {
      return known.length && !isCompatible(named, known)
        ? {kind: 'ask', suggestions: [named.id]}
        : match(named, 'name');
    }
    return {kind: 'none'};
  };
}
