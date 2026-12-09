import { ScanToAdd } from "./ScanToAdd";
import { HttpOpenFoodFactsClient } from "../infrastructure/OpenFoodFactsClient";
import { ProductRepository } from "../infrastructure/ProductRepository";
import { ScanToAddDatabaseAdapter } from "../infrastructure/ScanToAddDatabaseAdapter";

const repo = new ProductRepository();
const openFoodFactsClient = new HttpOpenFoodFactsClient();
const scanToAdd = new ScanToAdd(new ScanToAddDatabaseAdapter(repo), openFoodFactsClient);

export function getScanToAdd(): ScanToAdd {
  return scanToAdd;
}

export function getProductRepository(): ProductRepository {
  return repo;
}

/** TEMPORARY (recipe_module, step 0): used by the scanner's OFF category preview. */
export function getOpenFoodFactsClient(): HttpOpenFoodFactsClient {
  return openFoodFactsClient;
}
