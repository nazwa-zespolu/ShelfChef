# Moduł przepisów: stan prac

Aktualizacja: 2026-12-25. Nowa sesja zaczyna od tego pliku. Szczegóły i uzasadnienia są w [recipe-dataset.md](recipe-dataset.md).

## Jak pracujemy

- Planowanie i praca odbywają się w repo, w jednej sesji. Nie piszemy promptów w osobnym czacie.
- Jeden etap to jedna gałąź i jeden PR do `main`. Osobny worktree tylko wtedy, gdy dwie rzeczy naprawdę idą równolegle.
- Na koniec etapu aktualizujemy ten plik.

## Zrobione

| Etap | Wynik |
| --- | --- |
| Słownik składników | `tools/recipes/data/vocabulary.json`, 338 pozycji |
| Lista dań | `tools/recipes/data/dishes.jsonl`, 2035 dań |
| Test składu (e250) | `tools/recipes/notes/e250-check.md` |
| Zapis tagów OFF przy skanie | kolumny w `product_definitions`, migracja 002 |
| Zestaw testowy rozpoznawania | 46 produktów, `tools/recipes/notes/testset.md` |
| Rozpoznawanie: reguły (tagi, nazwa, surowe czy przetworzone) | `src/domain/productRecognition.ts` i paczka `src/assets/data/recognition.json`; na zestawie 41 trafień, 5 pytań, 0 pomyłek. Aplikacja jeszcze tego nie wywołuje |
| Pilot i poprawki po nim | `tools/recipes/data/recipes.jsonl`: 64 przepisy i 1 pominięte danie; uwagi w `tools/recipes/notes/pilot-review.md` |

## Następne

1. Podłączenie rozpoznawania do skanu: zapis `categories_tags`, `vocabulary_ids` i `vocabulary_source`, etykieta „kurczak · zmień”, pytanie przy mięsie i rybach, wybór ze słownika. Po zmianie słownika uruchom `npm run build:recognition` w `tools/recipes`.
   Odłożone: tolerancja literówek (trygramy), usuwanie marki z nazwy, tabela EAN, dokładne liczenie składników (15.8).
2. Przegląd przepisów przez człowieka, potem pozostałe ok. 1970, porcjami po 30–50 z walidacją (`npm run validate` w `tools/recipes`).
3. Test na prawdziwych spiżarniach, potem dopasowanie i ekrany.
4. Zdjęcia.

## Decyzje podjęte (2026-12-25)

- Wino białe, wino czerwone i piwo są w słowniku.
- Płynne żółtko tam, gdzie jest typowe, z ostrzeżeniem w kroku.
- Dieta liczy się z wymaganych składników; aplikacja pokazuje uwagę, gdy opcjonalny ją zmienia.
- Do limitu 12 składników nie wlicza się soli, pieprzu, wody, oleju i oliwy. Limit 8 składników spoza podstawowych zostaje.
- Namaczanie i marynowanie przez noc: pole `advanceHours`, poza `timeMin`.
- Dania z surowego mięsa i surowej ryby są pomijane (`skip`).

## Do podjęcia

- Limit 8 składników obcina smak zup i duszonych mięs (6 z 14 w ostatniej próbie). Liczyć tylko wymagane?
- Otwarte punkty słownika: `tools/recipes/notes/review-todo.md`.
