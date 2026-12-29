/**
 * Schemat przepisu (sekcja 6 poradnika recipe-dataset.md) z polem `dishId`, które łączy przepis z daniem.
 * Identyfikatory składników i zamienników są sprawdzane względem data/vocabulary.json.
 * Reguły z sekcji 7 (liczba składników, kroki, czas, kotwica…) sprawdza 05-validate.ts, nie schemat.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { DATA_DIR } from "./common.js";

export const TRI = z.union([z.boolean(), z.literal("maybe")]);
export type Tri = z.infer<typeof TRI>;

export const DIET_FLAGS = ["vegetarian", "vegan", "glutenFree", "lactoseFree"] as const;
export type DietFlag = (typeof DIET_FLAGS)[number];

export interface VocabEntry {
  id: string;
  namePl: string;
  synonymsPl: string[];
  formsPl: string[];
  group: string;
  staple: boolean;
  broaderThan?: string[];
  diet: Record<DietFlag, Tri>;
}

export function loadVocabulary(): VocabEntry[] {
  return JSON.parse(readFileSync(path.join(DATA_DIR, "vocabulary.json"), "utf8"));
}

export const vocabulary = loadVocabulary();
const vocabularyIds = vocabulary.map((e) => e.id) as [string, ...string[]];

/** `z.enum` przy błędzie wypisuje wszystkie 335 wartości; tu wystarczy zły identyfikator. */
const IngredientId = z.enum(vocabularyIds, {
  errorMap: (_issue, ctx) => ({ message: `id spoza słownika: ${JSON.stringify(ctx.data)}` }),
});

export const UNITS = ["g", "ml", "szt", "łyżka", "łyżeczka", "szczypta"] as const;

export const Ingredient = z
  .object({
    id: IngredientId,
    qty: z.number().positive().nullable(),
    unit: z.enum(UNITS).nullable(),
    required: z.boolean(),
    substitutes: z.array(IngredientId),
    note: z.string().min(1).nullable(),
  })
  .strict();

export const Recipe = z
  .object({
    dishId: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    title: z.string().min(3),
    servings: z.number().int().positive(),
    timeMin: z.number().int().positive(),
    /** Ile godzin wcześniej trzeba zacząć (namaczanie, marynowanie przez noc); nie wchodzi w timeMin. */
    advanceHours: z.number().int().min(4).max(168).nullable(),
    difficulty: z.enum(["łatwe", "średnie", "trudne"]),
    ingredients: z.array(Ingredient),
    steps: z.array(z.string().min(1)),
  })
  .strict();

export type Recipe = z.infer<typeof Recipe>;

/** Świadoma odmowa autora: brak składnika z tytułu albo danie, którego nie da się zrobić bezpiecznie. */
export const Skip = z.object({ dishId: Recipe.shape.dishId, skip: z.string().min(5) }).strict();
export type Skip = z.infer<typeof Skip>;
