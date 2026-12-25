# Moduł przepisów: stan prac

Aktualizacja: 2026-12-25. Nowa sesja zaczyna od tego pliku. Szczegóły i uzasadnienia są w [recipe-dataset.md](recipe-dataset.md).

## Jak pracujemy

- Planowanie i praca odbywają się w repo, w jednej sesji. Nie piszemy promptów w osobnym czacie.
- Jeden etap to jedna gałąź i jeden PR do `main`. Osobny worktree tylko wtedy, gdy dwie rzeczy naprawdę idą równolegle.
- Na koniec etapu aktualizujemy ten plik.

## Zrobione

| Etap | Wynik |
| --- | --- |
| Słownik składników | `tools/recipes/data/vocabulary.json`, 335 pozycji |
| Lista dań | `tools/recipes/data/dishes.jsonl`, 2035 dań |
| Test składu (e250) | `tools/recipes/notes/e250-check.md` |
| Zapis tagów OFF przy skanie | kolumny w `product_definitions`, migracja 002 |
| Zestaw testowy rozpoznawania | 46 produktów, `tools/recipes/notes/testset.md`; test czeka na kaskadę (pominięty) |
| Pilot 50 przepisów | `tools/recipes/data/recipes.pilot.jsonl`, uwagi w `tools/recipes/notes/pilot-review.md` |

## Następne

1. PR obecnej gałęzi do `main` (najpierw wciągnąć `main` z Expo 58).
2. Poprawki po pilocie: prompt (P1–P6) i słownik (S1–S4) z `pilot-review.md`.
3. Kaskada rozpoznawania w aplikacji (sekcja 15), mierzona zestawem testowym.
4. Pozostałe przepisy, porcjami po 30–50 z walidacją.
5. Test na prawdziwych spiżarniach, potem dopasowanie i ekrany.
6. Zdjęcia.

## Decyzje do podjęcia

- Alkohol: 9 dań ma w tytule wino lub piwo, a słownik ich nie zawiera. Dodać pozycje czy usunąć dania?
- Jajka: żółtka zawsze ścięte czy płynne z ostrzeżeniem (szakszuka, jajka po turecku)?
- Dieta: czy składniki opcjonalne mają wpływać na oznaczenie?
- Limit 12 składników: czy wliczać sól, wodę i olej?
- Namaczanie przez noc: osobne pole czy tylko wzmianka w pierwszym kroku?
- Jakość: ktoś poza modelem, który pisał przepisy, powinien przeczytać pilota.
- Słownik: otwarte punkty w `tools/recipes/notes/review-todo.md`.
