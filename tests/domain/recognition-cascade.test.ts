import {readFileSync} from "node:fs";
import {join} from "node:path";

// Test set for the product recognition cascade (recipe-dataset.md 15.7).
// Cases and OFF responses live in tests/fixtures; notes/testset.md describes them.
// The cascade is not implemented yet, so every test here is a todo or skipped.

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

describe("product recognition cascade (15.7)", () => {
  const products = new Map(cases.map((c) => [c.ean, loadOffProduct(c.ean)]));

  // Replace with the cascade call once it exists, then drop .skip.
  describe.skip.each(cases)("$ean $name", (testCase) => {
    it(`returns ${JSON.stringify(testCase.expected)}`, () => {
      const response = products.get(testCase.ean);
      expect(response?.code).toBe(testCase.ean);
    });
  });

  it.todo("layer 3 (tags + ingredients + name): count hits, acceptable, asks and mistakes");
  it.todo("layer 4 (name only): count hits, acceptable, asks and mistakes");
  it.todo("full cascade: no result from a case's mistakes list");
  it.todo("full cascade: the number of mistakes stays at or below the agreed threshold");
  it.todo("meat and fish: the confirm prompt default matches the case's confirm field");
});
