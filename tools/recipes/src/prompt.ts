/**
 * Składa prompt autora przepisów: prompts/recipe.md ze słownikiem w miejscu {{VOCABULARY}}.
 *
 *   npm run -s prompt:recipe > .cache/recipe-prompt.md
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { ROOT } from "./common.js";
import { vocabulary } from "./recipe-schema.js";

const PLACEHOLDER = "\n{{VOCABULARY}}\n";

const template = readFileSync(path.join(ROOT, "prompts", "recipe.md"), "utf8");
if (template.split(PLACEHOLDER).length !== 2) throw new Error("prompts/recipe.md musi mieć dokładnie jeden wiersz {{VOCABULARY}}");
const list = vocabulary.map((e) => `${e.id} — ${e.namePl}`).join("\n");
process.stdout.write(template.replace(PLACEHOLDER, () => `\n${list}\n`));
