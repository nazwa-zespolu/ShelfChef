# Pipeline przepisów

Osobny pakiet Node, niezależny od aplikacji. Buduje dane modułu przepisów. Stan prac: [`recipe_module/STATUS.md`](../../recipe_module/STATUS.md), uzasadnienia: [`recipe_module/recipe-dataset.md`](../../recipe_module/recipe-dataset.md).

```
słownik (vocabulary.json) → lista dań (dishes.jsonl) → przepisy (recipes.jsonl) → strona do przeglądu
```

## Generowanie przepisów

```bash
npm install
npm run generate -- --batches 3 --spread          # próba: 3 porcje z różnych miejsc listy
npm run generate -- --size 20 --parallel 4        # wszystko, co zostało
```

Potrzebny jest zalogowany Claude Code (`claude`). Skrypt usuwa ze środowiska zmienne `ANTHROPIC_*`, więc praca idzie z abonamentu, a nie z klucza API.

### Każda porcja ma nowy kontekst

Dania są dzielone na porcje, np. po 20. Skrypt `src/04-generate.ts` prowadzi każdą porcję przez cztery etapy:

| Etap | Kto | Co dostaje |
| --- | --- | --- |
| 1. Pisanie | nowe uruchomienie `claude -p` | instrukcja autora ze słownikiem i dania z tej porcji |
| 2. Walidacja i poprawki | walidator (kod), a przy błędach nowe uruchomienie na każdą rundę, najwyżej 3 | instrukcja autora, tylko odrzucone przepisy i lista ich błędów |
| 3. Recenzja | nowe uruchomienie | instrukcja recenzenta i gotowe przepisy, bez historii ich pisania |
| 4. Zapis | skrypt | dopisuje do `data/recipes.jsonl` i `data/recipe-reviews.jsonl` |

Uruchomienia nie widzą siebie nawzajem ani wcześniejszych porcji:

- Kontekst nie rośnie, więc setna porcja powstaje w takich samych warunkach jak pierwsza.
- Recenzent nie zna toku myślenia autora, więc ocenia sam przepis.
- Porcje mogą iść równolegle, a przerwana nie psuje pozostałych.
- Minus: autor nie wie, co powstało w innych porcjach. Powtórki wyłapuje dopiero walidator na całym zbiorze.

Model nie ma żadnych narzędzi. Dostaje tekst i oddaje wiersze JSON, a pliki zapisuje tylko skrypt. Poprawka recenzenta też przechodzi przez walidator; odrzucona zostaje jako uwaga „do sprawdzenia”.

### Przerwanie i limity

- Wyniki etapów są w `.cache/generate/<porcja>/`. To samo polecenie wznawia pracę od miejsca przerwania.
- Po trafieniu w limit abonamentu skrypt ponawia co 10 minut, najdłużej 14 godzin. Inne błędy, np. brak logowania, zatrzymują całość.
- Zużycie tokenów każdego uruchomienia jest w `.cache/generate/usage.jsonl`.

## Po generowaniu

```bash
npm run validate   # sprawdza cały zbiór → notes/recipes-validation.md
npm run preview    # strona do oceniania → .cache/przepisy.html
```

## Pliki

| Plik | Zawartość |
| --- | --- |
| `prompts/recipe.md`, `prompts/review.md` | instrukcje autora i recenzenta |
| `src/recipe-schema.ts`, `src/05-validate.ts` | schemat i reguły walidacji |
| `data/recipes.jsonl` | przepisy, a dla pominiętych dań powód (`skip`) |
| `data/recipe-reviews.jsonl` | co poprawił recenzent i co zostawił człowiekowi |
