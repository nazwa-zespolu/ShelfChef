import {readFileSync} from "node:fs";
import {join} from "node:path";
import {createProductRecognizer, RecognitionData, RecognitionResult} from "../../src/domain/productRecognition";

// Test set for the product recognition cascade (recipe-dataset.md 15.7).
// Cases and OFF responses live in tests/fixtures; notes/testset.md describes them.
// A question is never a mistake; a wrong entry always is.

type VocabularyId = string;

interface RecognitionCase {
  ean: string;
  name: string;
  source: "17.1" | "off-search";
  query?: string;
  kind: "ingredient" | "not-ingredient" | "out-of-vocabulary";
  group: string | null;
  expected: VocabularyId[] | "ask" | "none";
  truth?: VocabularyId[];
  acceptable?: VocabularyId[];
  mistakes?: VocabularyId[];
  confirm?: "default-raw" | "no-default";
  signal?: "strong" | "weak" | "none";
  note: string;
}

interface OffProductResponse {
  code: string;
  status: number;
  product: Record<string, unknown>;
}

const FIXTURES = join(__dirname, "../fixtures");

const cases: RecognitionCase[] = JSON.parse(
  readFileSync(join(FIXTURES, "recognition-cases.json"), "utf-8"),
).cases;

const loadOffProduct = (ean: string): OffProductResponse =>
  JSON.parse(readFileSync(join(FIXTURES, "off-products", `${ean}.json`), "utf-8"));

const data: RecognitionData = JSON.parse(
  readFileSync(join(__dirname, "../../src/assets/data/recognition.json"), "utf-8"),
);
const recognize = createProductRecognizer(data);

const tagList = (value: unknown) => (Array.isArray(value) ? (value as string[]) : []);

function recognizeCase(testCase: RecognitionCase, withTags = true): RecognitionResult {
  const {product} = loadOffProduct(testCase.ean);
  return recognize({
    name: String(product.product_name_pl || product.product_name || ""),
    categoriesTags: withTags ? tagList(product.categories_tags) : [],
    ingredientsTags: tagList(product.ingredients_tags),
    additivesTags: tagList(product.additives_tags),
  });
}

function judge(testCase: RecognitionCase, result: RecognitionResult) {
  if (result.kind !== "match") {
    return result.kind;
  }
  const correct = Array.isArray(testCase.expected) ? testCase.expected : [];
  if (correct.includes(result.vocabularyId)) {
    return "hit";
  }
  return testCase.acceptable?.includes(result.vocabularyId) ? "acceptable" : "mistake";
}

function tally(withTags: boolean) {
  const counts = {hit: 0, acceptable: 0, ask: 0, none: 0, mistake: 0};
  for (const testCase of cases) {
    counts[judge(testCase, recognizeCase(testCase, withTags))]++;
  }
  return counts;
}

describe("product recognition cascade (15.7)", () => {
  it.each(cases)("$ean $name", (testCase) => {
    const result = recognizeCase(testCase);
    if (Array.isArray(testCase.expected)) {
      expect(result).toMatchObject({kind: "match", vocabularyId: testCase.expected[0]});
    } else {
      expect(result.kind).not.toBe("match");
    }
    if (testCase.confirm) {
      expect(result).toMatchObject({confirm: testCase.confirm});
    }
  });

  it("makes no mistakes with tags and name", () => {
    expect(tally(true)).toMatchObject({mistake: 0, acceptable: 0, hit: 41});
  });

  // Names alone read "Salami cheese" as salami; the tags are what corrects it.
  it("makes one known mistake when only the name is used", () => {
    expect(tally(false)).toEqual({hit: 40, acceptable: 0, ask: 0, none: 5, mistake: 1});
  });

  it("uses a bundle built from the current vocabulary", () => {
    const vocabulary = JSON.parse(
      readFileSync(join(__dirname, "../../tools/recipes/data/vocabulary.json"), "utf-8"),
    ) as {id: string; formsPl: string[]; offTags: string[]; excludeTags: string[]; excludeWords: string[]}[];
    // Fails after a vocabulary change until `npm run build:recognition` is run in tools/recipes.
    expect(data.entries.map((e) => [e.id, e.forms, e.offTags, e.excludeTags, e.excludeWords])).toEqual(
      vocabulary.map((e) => [e.id, e.formsPl, e.offTags, e.excludeTags, e.excludeWords]),
    );
  });
});

describe("raw or processed confirmation (15.8)", () => {
  const chicken = (extra: {name?: string; additivesTags?: string[]; ingredientsTags?: string[]; categoriesTags?: string[]}) =>
    recognize({name: "Filet z kurczaka", categoriesTags: ["en:chicken-breasts"], ...extra});

  it.each([
    ["plain fillet", {}, "default-raw"],
    ["nitrite in the ingredients", {additivesTags: ["en:e250"]}, "default-processed"],
    ["only phosphates", {additivesTags: ["en:e451"]}, "no-default"],
    ["many other ingredients", {ingredientsTags: ["en:chicken-meat", "en:sugar", "en:garlic", "en:paprika"]}, "no-default"],
    ["meat, water and salt", {ingredientsTags: ["en:chicken-meat", "en:water", "en:salt"]}, "default-raw"],
    ["no OFF data at all", {categoriesTags: []}, "no-default"],
    ["no OFF data, but the name says raw", {name: "Surowy filet z kurczaka", categoriesTags: []}, "default-raw"],
  ])("%s", (_label, extra, confirm) => {
    expect(chicken(extra)).toEqual({
      kind: "match",
      vocabularyId: "en:chickens",
      source: "categoriesTags" in extra ? "name" : "tags",
      confirm,
    });
  });
});

describe("conflicting or missing signals", () => {
  it("asks when the name points outside the branch of the tags", () => {
    expect(recognize({name: "Masło", categoriesTags: ["en:sodas"]})).toEqual({kind: "ask", suggestions: ["en:butters"]});
  });

  it("returns none when neither tags nor name say anything", () => {
    expect(recognize({name: "Xyz 500 g", categoriesTags: []})).toEqual({kind: "none"});
  });

  it("recognises wine but not wine vinegar as wine", () => {
    expect(recognize({name: "Wino czerwone wytrawne", categoriesTags: []})).toMatchObject({vocabularyId: "en:red-wines"});
    expect(recognize({name: "Ocet z czerwonego wina", categoriesTags: []})).not.toMatchObject({vocabularyId: "en:red-wines"});
  });
});
