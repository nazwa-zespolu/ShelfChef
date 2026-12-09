import {readFileSync} from "node:fs";
import {join} from "node:path";

import {filterTaxonomyTags} from "../../src/domain/offTags";
import {HttpOpenFoodFactsClient} from "../../src/infrastructure/OpenFoodFactsClient";

const loadFixture = (name: string): {code: string} & Record<string, unknown> =>
  JSON.parse(readFileSync(join(__dirname, "../fixtures/off", `${name}.json`), "utf-8"));

const fetchFixture = (name: string) => {
  const payload = loadFixture(name);
  const fetchFn = jest.fn(async (_url: string) => ({
    status: 200,
    ok: true,
    json: async () => payload,
  }));
  const client = new HttpOpenFoodFactsClient({fetchFn});
  return {fetchFn, result: client.fetchProductByEAN(payload.code)};
};

describe("HttpOpenFoodFactsClient product mapping", () => {
  it("requests the recognition fields together with the existing ones", async () => {
    const {fetchFn, result} = fetchFixture("full-tags");
    await result;

    const url = new URL(fetchFn.mock.calls[0][0]);
    expect(url.searchParams.get("fields")?.split(",")).toEqual([
      "product_name",
      "brands",
      "categories",
      "image_url",
      "categories_tags",
      "ingredients_analysis_tags",
      "allergens_tags",
      "ingredients_tags",
      "additives_tags",
      "product_name_pl",
      "lang",
    ]);
  });

  it("maps a product with full tags, keeping the existing fields unchanged", async () => {
    await expect(fetchFixture("full-tags").result).resolves.toEqual({
      ean: "5900120010277",
      name: "Mleko 1,5% bez laktozy",
      brand: "Łaciate",
      category: "Nabiał",
      imageUrl:
        "https://images.openfoodfacts.org/images/products/590/012/001/0277/front_pl.jpg",
      off: {
        categoriesTags: ["en:dairies", "en:milks", "en:uht-milks", "en:lactose-free-milk"],
        ingredientsAnalysisTags: ["en:palm-oil-free", "en:non-vegan", "en:vegetarian"],
        allergensTags: ["en:milk"],
        ingredientsTags: ["en:milk", "en:dairy", "en:lactase"],
        additivesTags: [],
        productNamePl: "Mleko 1,5% bez laktozy",
        lang: "pl",
      },
    });
  });

  it("maps a product without categories to empty tag lists", async () => {
    await expect(fetchFixture("no-categories").result).resolves.toEqual({
      ean: "5903154549751",
      name: "Wiśnie Bez Pestek",
      brand: "Mroźna Kraina",
      category: undefined,
      imageUrl: undefined,
      off: {
        categoriesTags: [],
        ingredientsAnalysisTags: [],
        allergensTags: [],
        ingredientsTags: [],
        additivesTags: [],
        productNamePl: undefined,
        lang: "pl",
      },
    });
  });

  it("keeps tags outside the taxonomy unfiltered and drops a blank Polish name", async () => {
    const product = await fetchFixture("junk-tags").result;

    expect(product.category).toBe("Mrozonki warzywa");
    expect(product.off).toEqual({
      categoriesTags: [
        "en:plant-based-foods-and-beverages",
        "en:frozen-vegetables",
        "pl:Mrozonki warzywa",
        "en:Dagligvarer",
        "ko:고추장",
      ],
      ingredientsAnalysisTags: ["en:vegan-status-unknown"],
      allergensTags: ["pl:Żółtko jaja kurzego"],
      ingredientsTags: ["en:green-bean"],
      additivesTags: [],
      productNamePl: undefined,
      lang: "pl",
    });
    // Filtering happens later, against the taxonomy set from the data bundle.
    const taxonomy = new Set(["en:plant-based-foods-and-beverages", "en:frozen-vegetables"]);
    expect(filterTaxonomyTags(product.off.categoriesTags, taxonomy)).toEqual([
      "en:plant-based-foods-and-beverages",
      "en:frozen-vegetables",
    ]);
  });

  it("ignores tag fields that are not string arrays", async () => {
    const fetchFn = jest.fn(async () => ({
      status: 200,
      ok: true,
      json: async () => ({
        status: 1,
        product: {
          product_name: "Masło",
          categories_tags: "en:butters",
          allergens_tags: ["en:milk", 7, null, " ", " en:butter "],
          lang: 3,
        },
      }),
    }));
    const client = new HttpOpenFoodFactsClient({fetchFn});

    const product = await client.fetchProductByEAN("5900512985923");

    expect(product.off).toMatchObject({
      categoriesTags: [],
      allergensTags: ["en:milk", "en:butter"],
      lang: undefined,
    });
  });
});
