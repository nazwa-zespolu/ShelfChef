import {filterTaxonomyTags} from "../../src/domain/offTags";

describe("filterTaxonomyTags", () => {
  const taxonomy = new Set(["en:frozen-vegetables", "en:tomato-purees", "en:milk"]);

  it("keeps only tags from the allowed set, in their original order", () => {
    expect(
      filterTaxonomyTags(["en:tomato-purees", "en:Dagligvarer", "en:frozen-vegetables"], taxonomy),
    ).toEqual(["en:tomato-purees", "en:frozen-vegetables"]);
  });

  it("does not trust the en: prefix or near matches", () => {
    expect(
      filterTaxonomyTags(
        ["en:Groceries", "en:Dagligvarer", "en:Frozen-vegetables", "pl:Mrozonki warzywa", "ko:고추장"],
        taxonomy,
      ),
    ).toEqual([]);
  });

  it("filters allergen tags the same way", () => {
    expect(filterTaxonomyTags(["pl:Żółtko jaja kurzego", "en:milk"], taxonomy)).toEqual(["en:milk"]);
  });

  it("drops duplicates", () => {
    expect(filterTaxonomyTags(["en:milk", "en:milk"], taxonomy)).toEqual(["en:milk"]);
  });

  it("returns an empty list for no tags or an empty allowed set", () => {
    expect(filterTaxonomyTags([], taxonomy)).toEqual([]);
    expect(filterTaxonomyTags(["en:milk"], new Set())).toEqual([]);
  });
});
