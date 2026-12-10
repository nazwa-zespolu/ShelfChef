# Prompty dla agentów — 2026-12-09

Model: Claude Opus 5.5, effort medium, Claude Code. Wszystkie prompty zakładają, że w repo leży zaktualizowany `recipe-dataset.md`.

## Kolejność

```
A. Słownik ──┬──► B. Lista dań ──► C. Pilot 50 przepisów
             └──► D. Zestaw testowy rozpoznawania
E. Hipoteza składu (e250)        — niezależnie, od razu
F. Zmiany w skanie w aplikacji   — niezależnie, od razu
```

Od razu można puścić **A, E i F**. B i D startują po A, C po B.

Każdy agent w osobnym worktree i na osobnej gałęzi, żeby się nie blokowały:

```bash
git worktree add ../wt-vocab   -b recipes/vocabulary
git worktree add ../wt-e250    -b recipes/e250-check
git worktree add ../wt-scan    -b app/scan-categories
# po A: scal recipes/vocabulary, potem
git worktree add ../wt-dishes  -b recipes/dishes
git worktree add ../wt-testset -b recipes/recognition-testset
```

Wspólna zasada we wszystkich promptach: agent sam jest modelem, który podejmuje decyzje (wariant A z sekcji 11 poradnika). Nie wywołuje API Anthropic ani innych modeli.

---

## A. Słownik składników

```
Kontekst: budujemy offline'owy moduł przepisów dla aplikacji do spiżarni.
Cały plan jest w pliku recipe-dataset.md w repo (znajdź go). Przeczytaj
uważnie sekcje 1–4, 10, 15 i 17. Sekcja 3 zawiera wyniki pomiaru na
prawdziwych produktach — decyzje z niej są wiążące.

Zadanie: zbuduj słownik składników tools/recipes/data/vocabulary.json
(300–500 pozycji) wraz z walidatorem. Ty jesteś modelem, który wybiera
pozycje i uzupełnia pola — nie wywołuj żadnego API modeli.

Kroki:
1. Utwórz pakiet tools/recipes (package.json: tsx, zod, typescript;
   osobny od aplikacji). Dodaj .cache/ do .gitignore.
2. src/01-fetch-taxonomy.ts: pobierz do .cache/
   https://static.openfoodfacts.org/data/taxonomies/categories.json
   i ingredients.json. Ustaw User-Agent taki jak w OpenFoodFactsClient.ts.
3. src/02-vocabulary.ts, część "candidates": z węzłów en: odrzuć
   oczywiste nie-składniki (dania gotowe, słodycze, napoje, alkohole,
   węzły geograficzne typu en:milks-from-austria, marketingowe,
   en:*-and-their-products jako zbyt ogólne). Zapisz kandydatów
   pogrupowanych po gałęziach do .cache/candidates/<gałąź>.jsonl
   z polami: id, nazwy en/pl, liczba potomków, rodzice.
4. Przejdź gałąź po gałęzi i dopisuj decyzje do
   tools/recipes/data/vocabulary.draft.jsonl (jedna pozycja na linię,
   schemat z sekcji 4, w tym formsPl, excludeTags, excludeWords,
   confirmOnScan, diet). Po każdej gałęzi commit — praca ma być
   wznawialna: na starcie sprawdź, które gałęzie już są.
   Zasady wyboru:
   - składnik kuchni domowej w Polsce, poziom „co jest na liście
     zakupów”, nie kategoria sklepowa;
   - mięso i ryby na poziomie gatunku (kurczak, indyk, wieprzowina,
     wołowina, łosoś, dorsz…), kawałek nie jest pozycją; wyjątek:
     mięso mielone;
   - sery: pozycja ogólna „ser” + szczegółowe tylko tam, gdzie istnieje
     tag szczegółowy (mozzarella, feta, twaróg, serek kremowy…);
   - przetwory pomidorowe jako osobne pozycje (koncentrat, passata/
     przecier, pomidory z puszki, suszone, ketchup) — nigdy nie używaj
     en:tomato-sauces ani en:tomatoes-and-their-products jako offTags;
   - excludeTags dla mięsa i ryb co najmniej: en:prepared-meats,
     en:meat-preparations, en:sausages, en:hams, en:smoked-fishes,
     en:canned-foods, en:meals (tylko tagi istniejące w taksonomii);
   - formsPl: tylko rzeczowniki, odmiana przez przypadki, liczba
     pojedyncza i mnoga, plus warianty bez polskich znaków;
   - staple: sól, pieprz, olej, cukier, mąka pszenna, woda i podobne;
   - diet: uzupełnij sam, a tam, gdzie da się połączyć z
     ingredients.json (offIngredient), porównaj z flagami vegan/
     vegetarian stamtąd; rozbieżności wypisz do notatek.
5. Walidator (02-vocabulary.ts, część "validate", npm run
   validate:vocab) ze wszystkimi regułami z sekcji 4, w tym: tagi
   z offTags i excludeTags istnieją w taksonomii; brak duplikatów
   namePl i formsPl; liczba potomków każdej pozycji; pozycje będące
   przodkami innych; wymóg excludeTags dla mięsa/ryb/warzyw z
   gałęziami przetworów; lista węzłów niejednoznacznych zapisana do
   data/ambiguous-nodes.json.
6. Uruchom walidator, popraw błędy, zapisz wynik jako
   data/vocabulary.json (tablica) i zostaw .draft.jsonl obok.
7. Sprawdź pokrycie na 36 produktach z dodatku 17.1 poradnika
   (same tagi z tabeli, bez sieci): ile trafia w słownik, ile nie
   i dlaczego. Zapisz do notes/vocabulary-coverage.md.

Na koniec zapisz notes/review-todo.md: pozycje do ręcznej decyzji
(granulacja, wątpliwe excludeTags, rozbieżności diet, kolizje form),
z jednym zdaniem uzasadnienia przy każdej. Commit.

Nie zaczynaj listy dań ani przepisów. Nie modyfikuj kodu aplikacji.
```

---

## B. Lista dań (po scaleniu A)

```
Kontekst: plik recipe-dataset.md w repo, przeczytaj sekcje 4, 5 i 10.
Słownik jest w tools/recipes/data/vocabulary.json (szkic, przed
przeglądem człowieka — identyfikatory mogą się jeszcze zmienić).
Przeczytaj też tools/recipes/notes/review-todo.md (decyzje o słowniku).

Wnioski ze słownika (2026-12-10), wiążące:
- Kotwice biorą się z grup: mięso, ryby, wędliny i przetwory, jaja,
  nabiał, warzywa, grzyby, strączkowe, zboża (ryż, kasze), makarony.
  Id kotwicy to id pozycji słownika, także z prefiksem pl:.
- Mięso mielone, wątróbka (drobiowa/wieprzowa/wołowa), boczek surowy
  i boczek wędzony to osobne pozycje i osobne kotwice. Gatunek nie
  obejmuje mielonego: kotlety mielone mają kotwicę en:ground-meats,
  a nie wieprzowinę.
- Pozycje ogólne (ser, ryba, makaron, kasza, fasola, ryż, orzechy,
  grzyby) są kotwicą tylko wtedy, gdy danie naprawdę działa z każdą
  odmianą; inaczej kotwicą jest pozycja szczegółowa.
- Dieta pozycji jest trójstanowa (true/false/"maybe"). Przy szacowaniu
  udziału dań wegetariańskich licz "maybe" osobno (sery z podpuszczką,
  pesto, bulion): dania z serem to „wegetariańskie maybe”, nie pewne.

Zadanie: zbuduj listę dań tools/recipes/data/dishes.jsonl według
siatki z sekcji 5. Ty jesteś modelem — nie wywołuj API.

Kroki:
1. src/03-dishes.ts: wypisz kotwice (pozycje nie-staple z grup
   wymienionych wyżej) i
   komórki siatki kotwica × posiłek (śniadanie, obiad, kolacja,
   przekąska/deser), pomijając komórki bez sensu. Zapisz plan do
   .cache/dish-grid.json.
2. Idź kotwica po kotwicy. Na komórkę 6–10 tytułów, format z sekcji 5
   (id jako ASCII-slug, titlePl, titleEn, anchor, meal, cuisine,
   classic). Ograniczenia z sekcji 5: ok. połowa kuchnia polska/domowa,
   najwyżej 8 składników spoza staple, ok. 30% wegetariańskich i 10%
   wegańskich w skali całości, zwykła kuchnia bez specjalnego sprzętu.
   Dopisuj do dishes.jsonl, commit co ~10 kotwic; na starcie pomiń
   kotwice, które już mają dania.
3. Deduplikacja: najpierw po znormalizowanym tytule, potem w obrębie
   każdej kotwicy scal dania, które są tym samym pod inną nazwą.
4. Zapisz statystyki do notes/dishes-stats.md: liczba dań na posiłek,
   kuchnię, udział wege/wegan (szacunek z tytułów, osobno pewne
   i "maybe"), kotwice z najmniejszą liczbą dań.

Zatrzymaj się po liście dań. Nie generuj przepisów.
```

---

## C. Pilot: 50 przepisów (po B)

```
Kontekst: plik recipe-dataset.md w repo, przeczytaj sekcje 6, 7 i 11
(wariant A). Słownik: tools/recipes/data/vocabulary.json, dania:
tools/recipes/data/dishes.jsonl.

Zadanie: pilot 50 przepisów i walidator. Ty jesteś modelem —
nie wywołuj API.

Kroki:
1. Napisz tools/recipes/prompts/recipe.md — instrukcję dla autora
   przepisów według sekcji 6 (rola, zasady, required/substitutes,
   bezpieczna obróbka mięsa i jaj, kroki krótkie po polsku, bez marek,
   każdy składnik z kroków jest na liście składników, staple też).
   Słownik ma być wstawiany jako lista "id — namePl".
   Zasady wyboru składnika (wnioski ze słownika 2026-12-10):
   pozycja ogólna (ser, makaron, kasza, ryba…) tylko wtedy, gdy
   pasuje każda odmiana, inaczej szczegółowa; mięso mielone, wątróbka
   i boczek surowy/wędzony to osobne id, nie gatunek; „boczek” bez
   przymiotnika oznacza wędzony.
2. src/recipe-schema.ts: schemat zod Recipe z sekcji 6, z polem
   dishId; id składników walidowane względem słownika.
3. Wybierz 50 dań z dishes.jsonl, zróżnicowanych: wszystkie posiłki,
   kuchnia polska i inne, mięso/ryby/wege/wegan, różne kotwice.
   Zapisz wybór do data/pilot-dishes.jsonl.
4. Wygeneruj przepisy ściśle według prompts/recipe.md do
   data/recipes.pilot.jsonl, porcjami po 10, commit po porcji.
5. src/05-validate.ts (npm run validate): wszystkie reguły
   automatyczne z sekcji 7 (schemat, 3–12 składników, ≥2 kroki,
   timeMin, kotwica wśród wymaganych, nazwy składników spoza listy
   w krokach — szukanie formsPl całego słownika, Jaccard ≥0,8) oraz
   flagi diety liczone ze słownika, trójstanowo (sekcja 7: false, gdy
   któryś wymagany składnik ma false; true, gdy wszystkie true;
   inaczej "maybe"). Raport do
   notes/pilot-validation.md.
6. Popraw przepisy, które nie przechodzą, ale zapisz w raporcie, co
   i ile razy trzeba było poprawiać — to informacja o jakości promptu.
7. Zapisz notes/pilot-review.md: Twoje uwagi do promptu, typowe błędy,
   proponowane zmiany w prompts/recipe.md (nie wprowadzaj ich — to
   decyzja po przeglądzie człowieka).

Nie generuj więcej niż 50 przepisów.
```

---

## D. Zestaw testowy rozpoznawania (po scaleniu A)

```
Kontekst: plik recipe-dataset.md w repo, przeczytaj sekcje 3, 9, 15
i 17. Słownik: tools/recipes/data/vocabulary.json.

Zadanie: zestaw testowy do kaskady rozpoznawania produktu (15.7).

Kroki:
1. Dla 36 EAN-ów z dodatku 17.1 pobierz z API OFF (world.openfoodfacts.
   org/api/v2/product/<ean>) pola: product_name, product_name_pl, lang,
   brands, categories_tags, ingredients_tags, additives_tags,
   ingredients_analysis_tags, allergens_tags, labels_tags. Ten sam
   User-Agent co OpenFoodFactsClient.ts, najwyżej 15 zapytań na minutę.
   Zapisz surowe odpowiedzi jako fixture'y w
   tests/fixtures/off-products/<ean>.json.
2. Dla 8–10 produktów mięsnych i rybnych z różnych kategorii (surowe,
   wędzone, parówki, konserwy) znajdź EAN-y przez wyszukiwarkę OFF
   (produkty z Polski, najwyżej 10 zapytań wyszukiwania na minutę)
   i dodaj je tak samo.
   Uwaga: słownik ma pola freeTags (tagi spoza taksonomii, np.
   ko:고추장) i withinTags; pozycje bez węzła mają id pl:. Gotowe
   fixture'y z tabel 17.1/17.2 i uproszczona kaskada do porównania są
   w tools/recipes/src/fixtures/ i tools/recipes/src/vocab-match.ts.
3. Zapisz tests/fixtures/recognition-cases.json: dla każdego EAN
   oczekiwane vocabulary_ids (ręcznie, Twoją oceną, według słownika),
   oczekiwany wynik "ask" tam, gdzie aplikacja powinna zapytać,
   "none" dla nie-składników, oraz krótką notatkę dlaczego.
4. Nie implementuj kaskady. Dodaj tylko pusty szkielet testu w tests/,
   który ładuje przypadki i fixture'y (test oznaczony jako todo/skip).
5. notes/testset.md: ile przypadków, rozkład grup, przypadki sporne.
```

---

## E. Hipoteza składu: czy e250 odróżnia przetwory (od razu)

```
Kontekst: plik recipe-dataset.md w repo, przeczytaj sekcje 3, 15.8
i 17.2.

Zadanie: sprawdź na danych OFF, czy skład odróżnia surowe mięso i
ryby od przetworów lepiej niż tagi kategorii.

Kroki:
1. Skrypt tools/recipes/src/experiments/e250-check.ts. Wyszukiwarką
   OFF (produkty z Polski, najwyżej 10 zapytań wyszukiwania na minutę,
   User-Agent jak w OpenFoodFactsClient.ts) zbierz ok. 80–120 produktów
   z zapytań: filet z kurczaka, pierś z kurczaka, udka, mięso mielone,
   schab, karkówka, boczek, wołowina, indyk, łosoś, dorsz, pstrąg,
   szynka, kiełbasa, parówki, polędwica, łosoś wędzony, tuńczyk.
   Pola: code, product_name, categories_tags, ingredients_tags,
   additives_tags, ingredients_n (jeśli jest), ingredients_text.
   Surowe odpowiedzi do .cache/experiments/.
2. Oznacz każdy produkt Twoją oceną z nazwy i składu: surowy /
   przetworzony / niejasny. Zapisz etykiety do
   tools/recipes/data/experiments/meat-labels.jsonl.
3. Porównaj reguły (jako przetworzony):
   a) tagi: en:prepared-meats, en:meat-preparations, en:sausages,
      en:hams, en:smoked-fishes, en:canned-foods;
   b) słowa w nazwie: wędzony/a, parówki, kiełbasa, szynka,
      polędwica, pieczony, gotowany, w sosie, marynowany, pasztet;
   c) dodatki: en:e250, en:e252, en:e251, fosforany (en:e450, e451,
      e452);
   d) skład: więcej niż 2 składniki poza mięsem/rybą i solą;
   e) kombinacje a+b, a+b+c, a+b+c+d.
   Dla każdej: trafienia, fałszywe alarmy, przeoczenia, ile produktów
   nie ma składu w ogóle.
4. Raport notes/e250-check.md: tabela wyników, rekomendacja reguły
   do 15.8, lista przypadków, na których wszystkie reguły zawodzą.

Nie zmieniaj poradnika ani kodu aplikacji.
```

---

## F. Skan w aplikacji: zapis kategorii (od razu)

```
Kontekst: plik recipe-dataset.md w repo, przeczytaj sekcje 3, 9 i 15.
Kod klienta OFF: infrastructure/OpenFoodFactsClient.ts.

Zadanie: przygotuj warstwę danych skanu pod przyszłe rozpoznawanie,
bez samej kaskady.

Kroki:
1. Rozszerz OFF_MINIMUM_FIELDS zgodnie z sekcją 9 (categories_tags,
   ingredients_analysis_tags, allergens_tags, ingredients_tags,
   additives_tags, product_name_pl, lang).
2. mapProduct: zachowaj obecne zachowanie dla istniejących pól,
   a dodatkowo zwracaj pełne listy tagów. Na razie bez filtrowania
   po taksonomii — dodaj funkcję filterTaxonomyTags(tags, allowedSet)
   w domain/ z testami, ale zbiór dozwolonych tagów wstrzykiwany
   z zewnątrz (pojawi się z paczką danych).
3. Schemat bazy: kolumny w product_definitions na categories_tags
   (JSON), vocabulary_ids (JSON, nullable), vocabulary_source
   (TEXT, nullable). Jeśli PR 3–4 migracji (expo-sqlite, wersjonowany
   schemat) nie są jeszcze scalone, nie rób migracji — opisz
   potrzebne zmiany w notes/scan-schema-todo.md i zrób tylko kroki 1–2.
4. Testy w tests/ dla mapProduct na fixture'ach: jeden produkt
   z pełnymi tagami, jeden bez kategorii, jeden ze śmieciowymi tagami
   (en:Dagligvarer, pl:…).
5. Uruchom lint i testy, commit.

Nie implementuj dopasowania przepisów ani kaskady rozpoznawania.
```
