/**
 * Krok: pobranie taksonomii OFF do .cache/.
 * User-Agent taki sam jak w src/infrastructure/OpenFoodFactsClient.ts.
 * Pomija pliki już pobrane (użyj --force, by pobrać ponownie).
 */
import { mkdir, writeFile, stat } from "node:fs/promises";
import { CACHE_DIR, OFF_USER_AGENT } from "./common.js";
import path from "node:path";

const TAXONOMIES = {
  "categories.json": "https://static.openfoodfacts.org/data/taxonomies/categories.json",
  "ingredients.json": "https://static.openfoodfacts.org/data/taxonomies/ingredients.json",
};

async function exists(p: string) {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const force = process.argv.includes("--force");
  await mkdir(CACHE_DIR, { recursive: true });
  for (const [file, url] of Object.entries(TAXONOMIES)) {
    const target = path.join(CACHE_DIR, file);
    if (!force && (await exists(target))) {
      console.log(`skip ${file} (already cached)`);
      continue;
    }
    console.log(`GET ${url}`);
    const res = await fetch(url, { headers: { "User-Agent": OFF_USER_AGENT, Accept: "application/json" } });
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    const text = await res.text();
    const nodes = Object.keys(JSON.parse(text)).length; // fail fast on garbage
    await writeFile(target, text);
    console.log(`  -> ${target} (${(text.length / 1e6).toFixed(1)} MB, ${nodes} nodes)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
