# Moduł przepisów: stan prac

Aktualizacja: 2026-12-29. Nowa sesja zaczyna od tego pliku. Szczegóły i uzasadnienia są w [recipe-dataset.md](recipe-dataset.md).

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
| Pilot i poprawki po nim | `tools/recipes/data/recipes.jsonl`: uwagi w `tools/recipes/notes/pilot-review.md` |
| Generator | `npm run generate` w `tools/recipes`, opis w [README](../tools/recipes/README.md): każda porcja i każda recenzja w nowym kontekście, wznawianie, czekanie na limit |
| Przepisy | 2009 przepisów i 26 pominiętych dań w `tools/recipes/data/recipes.jsonl`, 0 błędów walidatora. Nikt ich nie ugotował |

## Następne

1. Podłączenie rozpoznawania do skanu: zapis `categories_tags`, `vocabulary_ids` i `vocabulary_source`, etykieta „kurczak · zmień”, pytanie przy mięsie i rybach, wybór ze słownika. Po zmianie słownika uruchom `npm run build:recognition` w `tools/recipes`.
   Odłożone: tolerancja literówek (trygramy), usuwanie marki z nazwy, tabela EAN, dokładne liczenie składników (15.8).
2. Przegląd zbioru: powtórki z ostrzeżeń w `tools/recipes/notes/recipes-validation.md` i ocena losowych ok. 40 przepisów na stronie z `npm run preview`.
3. Test na prawdziwych spiżarniach, potem dopasowanie i ekrany.
4. Zdjęcia.

## Decyzje podjęte (2026-12-25)

- Wino białe, wino czerwone i piwo są w słowniku.
- Płynne żółtko tam, gdzie jest typowe, z ostrzeżeniem w kroku.
- Dieta liczy się z wymaganych składników; aplikacja pokazuje uwagę, gdy opcjonalny ją zmienia.
- Do limitu 12 składników nie wlicza się soli, pieprzu, wody, oleju i oliwy. Do limitu 8 składników spoza podstawowych liczą się tylko wymagane.
- Namaczanie i marynowanie przez noc: pole `advanceHours`, poza `timeMin`. Najwyżej 7 dni (168 godzin), dla kiszonek i zakwasu.
- Dania z surowego mięsa i surowej ryby są pomijane (`skip`).

## Do podjęcia

- Drugi, pełniejszy wariant dla klasyków (dania z `classic: true`): zbiór jest już gotowy, więc można zacząć.
- 20 dań pominiętych przez brak składnika w słowniku (np. bryndza, kimchi, makaron soba): uzupełnić słownik i wygenerować czy zostawić.
- Ogórki konserwowe: główny składnik w `dishes.jsonl` jest wynikiem przepisu, trzeba go zmienić.
- Otwarte punkty słownika: `tools/recipes/notes/review-todo.md`.
