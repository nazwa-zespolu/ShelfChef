# Zestaw testowy rozpoznawania produktu (15.7)

Stan: 2026-12-18, rozstrzygnięcia 2026-12-24. Pliki:

- `tests/fixtures/off-products/<ean>.json` — surowe odpowiedzi `/api/v2/product/<ean>` z polami ze skanu (`product_name`, `product_name_pl`, `lang`, `brands`, `categories_tags`, `ingredients_tags`, `additives_tags`, `ingredients_analysis_tags`, `allergens_tags`, `labels_tags`). Pobrane z tym samym `User-Agent` co `OpenFoodFactsClient.ts`, z limitem 15 zapytań na minutę. JSON jest tylko sformatowany, treść bez zmian.
- `tests/fixtures/recognition-cases.json` — ręczne etykiety według `tools/recipes/data/vocabulary.json` (335 pozycji). Opis pól jest w kluczu `_doc` pliku.
- `tests/domain/recognition-cascade.test.ts` — od 2026-12-25 sprawdza kaskadę aplikacji (`src/domain/productRecognition.ts`): 41 trafień, 5 pytań, 0 pomyłek. Słownik był poprawiany na tych samych 46 produktach, więc na nowych skanach wynik będzie prawdopodobnie gorszy.

## Liczby

**46 przypadków:** 36 skanów z dodatku 17.1 i 10 produktów mięsnych i rybnych z wyszukiwarki OFF (produkty z Polski).

| Oczekiwany wynik | Liczba |
| --- | --- |
| konkretne `vocabulary_ids` | 41 |
| `"none"` (1 nie-składnik, 3 spoza słownika) | 4 |
| `"ask"` | 1 |

Dodatkowo 9 przypadków ma `acceptable` (pozycja ogólna zamiast szczegółowej nie jest błędem), a 26 ma listę `mistakes` z konkretnymi pułapkami. Trzy przypadki mięsa i ryb mają pole `confirm`, wszystkie `default-raw`.

**Według grupy słownika** (grupa oczekiwanej pozycji):

| Grupa | Przypadki |
| --- | --- |
| warzywa | 7 |
| makarony | 6 |
| nabiał | 6 |
| wędliny i przetwory | 6 |
| sosy i dodatki | 5 |
| zboża | 4 |
| ryby | 2 |
| mięso | 1 |
| orzechy i nasiona, słodkie i do pieczenia, inne, jaja, owoce | po 1 |
| bez pozycji (spoza słownika / nie-składnik) | 3 / 1 |

Cztery produkty nie mają w OFF żadnej kategorii (fusilli, makaron chow mein, wiśnie, łosoś surowy Frisco), a ryż do sushi ma tylko tag spoza taksonomii.

**Mięso i ryby (10 z wyszukiwarki + Prosciutto Cotto z 17.1):** surowe (filet z kurczaka, 2 × łosoś), wędzone (boczek, pstrąg), parówki (z kurczaka, z indyka, bezmięsne), konserwy (tuńczyk, konserwa turystyczna). Makreli wędzonej i szprotów nie udało się wyszukać: wyszukiwarka OFF zwracała 503, a zapytanie o kategorię `en:sprats` zwróciło 0 wyników. Wykonano 19 zapytań wyszukiwania, nie więcej niż 10 na minutę.

## Jak czytać `expected`

- Tablica: kaskada powinna zwrócić dokładnie te pozycje.
- `"ask"`: sygnały są sprzeczne albo nie ma podstaw do wyboru, więc aplikacja powinna zapytać. `truth` podaje poprawną odpowiedź, jeśli jest znana.
- `"none"`: żadna pozycja nie pasuje.
- Pozycje z `confirmOnScan` i tak wywołują pytanie potwierdzające (15.1). Nie oznaczam ich jako `"ask"`: o tym, czy pytanie ma domyślną odpowiedź, mówi pole `confirm`.
- Propozycja punktacji: pytanie nigdy nie jest pomyłką (15.7), a wynik z `acceptable` jest trafieniem mniej dokładnym.

## Przypadki sporne i rozstrzygnięcia (2026-12-24)

Zmiany w słowniku są zapisane w `data/changes/2026-12-24-recognition-testset.json` i nałożone przez `upsert` (który dostał przy tym pola `addForms`, `removeForms`, `addSynonyms`, `removeSynonyms`).

1. **Pudliszki Tomatpuré (5900783009960) → koncentrat.** OFF ma błędny tag `en:tomato-purees`; `product_name_pl` to „Koncentrat Pomidorowy”, a duńskie „tomatpuré” (`lang: da`) to koncentrat. **Zmiana:** „tomatpuré”/„tomatpure” przeniesione z passaty do koncentratu, passata wyklucza słowo „koncentrat”. Nazwa odrzuca teraz tag i wskazuje koncentrat (15.5, drugi wiersz), więc oczekiwany wynik to koncentrat, nie pytanie. Wiersz w 17.1 i fixture potoku `kitchen-17-1.json` poprawione.
2. **Parówki Tarczyński z kurczaka (5908230515903) → parówka.** Tag `en:sausages` trafiał wprost w kiełbasę, bo produkt nie ma `en:frankfurter-sausages`. **Zmiana:** kiełbasa wyklucza słowa „parówk…”/„parowk…” (tak jak kabanosy).
3. **Bezmięsne parówki (5904754574907) → `"ask"`.** Tagi mięsne, etykieta `en:vegan`; „parówka” ma `vegetarian: false`. **Zmiana:** wszystkie przetwory mięsne (kiełbasa, parówka, szynka, salami, chorizo, kaszanka, kabanosy, boczek wędzony) wykluczają tag `en:meat-analogues` i słowa „bezmięsn…”, „wegańsk…”, „wegetariańsk…”, „roślinne”, „roślinna”, „vegan”. Osobnej pozycji na zamienniki nie dodaję: przepisy jej nie używają, a pytanie pozwala użytkownikowi świadomie wybrać „parówkę”.
4. **Pstrąg łososiowy wędzony (5901576051616) → `"none"`, bez zmian.** Słownik nie ma wędzonego pstrąga; surowy pstrąg słusznie odpada. Nowa pozycja (np. ogólna „ryba wędzona”) zmieniłaby dania i przepisy, więc to osobna decyzja przy pracy nad daniami.
5. **Łosoś surowy filet, Frisco (5902477042475) → łosoś, `confirm: default-raw`.** **Zmiana w 15.8:** gdy nie ma żadnego sygnału przetworzenia, a nazwa zawiera „surow”, podpowiedzią jest „surowy”. Przy sygnale przetworzenia słowo nic nie zmienia („boczek surowy wędzony” zostaje przetworem).
6. **Ser sałatkowo-kanapkowy (5900512700090) → ser, `acceptable`: feta. Bez zmian.** Tylko `en:cheeses`; ser solankowy, więc feta nie byłaby błędem, ale nazwa nie mówi „feta”.
7. **Warzywa na patelnię po grecku (5903154542653) → mieszanka warzyw. Bez zmian** — idę za decyzją słownika z 2026-12-10, nie za 17.1.
8. **Salami cheese (20980610) → ser. Bez zmian.** „Salami” wskazuje pozycję z innej grupy, więc pytanie jest dopuszczalne; reguła „pierwszy rzeczownik decyduje” jest polska i w angielskiej nazwie dałaby salami.
9. **Konserwa turystyczna (5904947609126) → `"none"`. Bez zmian.** Brak pozycji na konserwę mięsną; tag `en:pork` nie może dać wieprzowiny.

Dwa produkty z wyszukiwarki (filet z kurczaka 2837410005077 i łosoś Lidl 2884750003546) mają kody sklepowe na wagę (prefiks 2). W prawdziwym skanie EAN się zmienia, ale treść produktu jest reprezentatywna.

## Porównanie z uproszczoną kaskadą potoku

`tools/recipes/src/vocab-match.ts` (`Matcher.combined`) puszczony na surowych fixture'ach (nazwa: `product_name_pl`, potem `product_name`; tagi: pełne `categories_tags`), oceniony według etykiet z tego zestawu:

| Wynik | Przed zmianami (2026-12-18) | Po zmianach (2026-12-24) |
| --- | --- | --- |
| trafienie | 39 | 41 |
| pytanie | 4 | 5 |
| pomyłka | 3 | 0 |

Pytania to sos tysiąca wysp, Coca-Cola, pstrąg i konserwa (wszystkie oczekują `"none"`; węzeł niejednoznaczny przy milczącej nazwie) oraz bezmięsne parówki (oczekiwane pytanie; matcher zwraca `none` z adnotacją „ask”). Pomyłki sprzed zmian to Pudliszki, parówki z kurczaka i bezmięsne parówki — punkty 1–3 wyżej.

Fixture potoku `kitchen-17-1.json` zgadza się z tym zestawem dla wszystkich 36 skanów. `notes/vocabulary-coverage.generated.md` przegenerowany: same tagi dają teraz pomyłkę na Pudliszkach (tag OFF jest błędny), tagi z nazwą nadal 34/34.

Do uruchomienia porównania potrzebna jest taksonomia (`npm run fetch:taxonomy` w `tools/recipes`). Skrypt porównania nie jest w repo; w docelowym teście zastąpi go wywołanie kaskady aplikacji.
