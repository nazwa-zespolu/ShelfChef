# Moduł przepisów bez LLM na urządzeniu — poradnik budowy zbioru

Stan na 2026-11-16, uzupełniony 2026-12-09 o wyniki kroku 0 ([sekcja 3](#3-krok-0--pomiar-pokrycia-zanim-cokolwiek-zbudujesz)), mechanizm rozpoznawania produktu po kategorii, nazwie i składzie ([sekcja 15](#15-rozpoznawanie-produktu-kategoria-i-nazwa)), własną bazę definicji produktów z crawlerem ([sekcja 16](#16-własna-baza-definicji-produktów)) i objaśnienie licencji ODbL ([sekcja 12](#12-licencje)). Poradnik opisuje, jak zbudować zbiór kilku tysięcy przepisów powiązanych z tagami Open Food Facts, jak zautomatyzować generowanie dużymi modelami w chmurze i jak dołożyć zdjęcia. Zastępuje moduł `features/recipe-generator`, który usuwa PR 1 z [expo-migration.md](expo-migration.md).

Fragmenty kodu to szkice do przepisania, nie były uruchamiane. Fakty o OFF w [sekcji 2](#2-co-zostało-sprawdzone-w-off) sprawdziłem na żywych danych.

## 1. Pomysł w skrócie

Model językowy pracuje raz, na komputerze dewelopera. Aplikacja dostaje gotowy plik z przepisami i dopasowuje je do spiżarni zwykłym kodem, offline.

```
taksonomia OFF ──► słownik składników ──► lista dań ──► przepisy ──► walidacja ──► paczka w aplikacji
   (pobranie)        (~400 pozycji)       (~4000)      (~3000)                    (+ zdjęcia osobno)
```

Spoiwem jest **słownik składników**: zamknięta lista, w której każda pozycja wskazuje tagi kategorii OFF. Przepis odwołuje się wyłącznie do pozycji słownika, a zeskanowany produkt trafia do słownika przez swoje `categories_tags`.

| Decyzja | Wybór | Dlaczego |
| --- | --- | --- |
| Gdzie działa LLM | tylko w potoku budującym dane | brak modelu na telefonie, brak kosztu na użytkownika, offline-first zostaje |
| Identyfikator składnika | tag kategorii OFF (`en:milks`) | ten sam identyfikator przychodzi ze skanu produktu |
| Nazwa wyświetlana | własne pole `namePl` w słowniku | nazwy z taksonomii są w liczbie mnogiej i mają luki (sekcja 2) |
| Dopasowanie | obecność składnika, bez ilości | spiżarnia nie zna gramatury; ilości w przepisie są informacyjne |
| Zdjęcia | poza paczką aplikacji, pobierane i cache'owane | 3000 zdjęć to ponad 100 MB |

## 2. Co zostało sprawdzone w OFF

Dane pobrane 2026-11-16.

**Taksonomia kategorii** — `https://static.openfoodfacts.org/data/taxonomies/categories.json` (ok. 5 MB):

- 14 953 węzły, z czego 9 501 z prefiksem `en:`. Każdy ma `name` (słownik język → nazwa), `parents`, `children`.
- Tagi są w liczbie mnogiej: `en:milks`, `en:onions`, `en:garlics`, `en:basils`, `en:pastas`.
- **Polską nazwę ma tylko 1 238 węzłów.** Popularne zwykle ją mają (`en:milks` → „Mleko”, `en:garlics` → „Czosnek”), ale np. `en:potatoes` i `en:chicken-breasts` nie.
- Nazwy są kategoriami sklepowymi, nie składnikami: „Makarony”, „Masła”, „Kurczaki”. Do listy składników trzeba własnej formy: „makaron”, „masło”, „kurczak”.

**Taksonomia składników** — `.../taxonomies/ingredients.json` (ok. 4 MB):

- 6 849 węzłów w liczbie pojedynczej (`en:onion`, `en:garlic`), 2 534 z polską nazwą.
- Ok. 930 węzłów ma właściwości `vegan` i `vegetarian`, 76 ma `allergens`. Przykład: `en:egg` → vegan `no`, vegetarian `yes`, allergens `en:eggs`.
- Z taksonomią kategorii łączy ją tylko 78 jawnych powiązań (`expected_ingredients`) i 533 wspólne identyfikatory Wikidata. Pełnego mostu nie ma.

**API produktu** — pole `categories_tags`:

- Zawiera tagi kanoniczne **razem z przodkami**, od ogólnych do szczegółowych. Mleko UHT zwróciło: `en:dairies`, `en:milks-liquid-and-powder`, `en:milks`, …, `en:uht-milks`, `en:whole-milk-uht`.
- Zdarzają się śmieci spoza taksonomii (`pt:bebidas cafeína`). Trzeba filtrować do tagów istniejących w `categories.json`.
- `ingredients_analysis_tags` (`en:vegan`, `en:non-vegan`, `en:maybe-vegan`, `en:vegetarian`) i `allergens_tags` (`en:milk`, `en:gluten`) przychodzą w tej samej odpowiedzi.
- Na 6 próbnych EAN-ów: 4 miały dobre tagi, 1 nie miał żadnej kategorii (produkt o nazwie „maslo”), 1 nie istniał w bazie. To anegdota, nie pomiar — właściwy pomiar to krok 0 (wyniki w [sekcji 3](#wyniki-2026-12-09)).

**Wniosek dla projektu:** tag kategorii OFF nadaje się na identyfikator, ale nazwy polskie i flagi dietetyczne słownika trzeba uzupełnić samodzielnie. Taksonomia składników jest do tego dobrym źródłem pomocniczym.

## 3. Krok 0 — pomiar pokrycia (zanim cokolwiek zbudujesz)

Cały pomysł stoi na tym, że zeskanowane produkty mają sensowne `categories_tags`. Sprawdź to na własnych zakupach.

1. Zbierz 150–200 EAN-ów z prawdziwych kuchni zespołu (eksport z tabeli `product_definitions` wystarczy).
2. Skrypt pobiera dla każdego `fields=product_name,categories_tags,ingredients_analysis_tags,allergens_tags`. Użyj tego samego `User-Agent` i limitu co [OpenFoodFactsClient.ts](../infrastructure/OpenFoodFactsClient.ts) (15 zapytań na minutę).
3. Policz trzy liczby:
   - % produktów znalezionych w OFF,
   - % z co najmniej jednym tagiem z taksonomii,
   - % trafiających w słownik składników (da się policzyć dopiero po kroku 1; na początek oceń ręcznie na próbce).

| Wynik „trafia w słownik” | Co dalej |
| --- | --- |
| powyżej ~80% | buduj zgodnie z planem |
| 50–80% | buduj, ale dodaj fallback: użytkownik wybiera składnik ze słownika przy skanie, gdy tagów brak |
| poniżej 50% | fallback staje się główną ścieżką; rozważ dopasowanie po nazwie produktu do synonimów |

Progi są moją propozycją, nie normą. Przy większej skali zamiast API można użyć zrzutu bazy z `openfoodfacts.org/data` przefiltrowanego do Polski.

### Wyniki (2026-12-09)

Dwie próbki:

- **36 produktów zeskanowanych w kuchni** — głównie produkty suche, sosy, nabiał i mrożonki. Pełna lista w [dodatku](#17-dodatek-dane-z-kroku-0).
- **Ok. 40 polskich produktów mięsnych i rybnych wyszukanych w OFF po nazwie** (filet z kurczaka, mięso mielone, schab, łosoś, dorsz, karkówka, kiełbasy). Surowego mięsa nie było pod ręką. To wyniki wyszukiwarki, nie skany, więc proporcje są orientacyjne, ale mechanizmy się powtarzają.

**Trzy liczby (36 skanów, bez Coca-Coli jako nie-składnika):**

| Wskaźnik | Wynik |
| --- | --- |
| Znalezione w OFF | 36/36 |
| Co najmniej jeden tag z taksonomii | 32/36 (89%) |
| Trafia w słownik samymi tagami (ocena ręczna) | ok. 26/35 (74%) |
| Trafia w słownik tagami i nazwą | ok. 31/35 (89%) |

Przy tej liczebności błąd szacunku to kilkanaście punktów procentowych. Wynik mieści się w przedziale 50–80% samymi tagami i przekracza 80% z nazwą.

**Według grup:**

| Grupa | Same tagi | Tagi + nazwa |
| --- | --- | --- |
| Produkty suche, sosy, przetwory | dobrze | bardzo dobrze |
| Nabiał | dobrze; sery zwykle tylko `en:cheeses` | dobrze |
| Mrożonki warzywne | słabo — tagi kończą się na `en:frozen-vegetables` | dobrze |
| Mięso, ryby | gatunek tak; surowe/przetworzone i kawałek nie | gatunek + zapora na przetwory; reszta pytaniem |

**Wnioski:**

1. **Problemem jest precyzja, nie pokrycie.** Część produktów kończy się na ogólnym węźle: Prosciutto Cotto ma tylko `en:meats` i `en:pork`, ser sałatkowy i „Salami cheese” tylko `en:cheeses`, fasolka szparagowa tylko `en:frozen-vegetables`, sriracha i gochujang ten sam `en:hot-sauces`.
2. **Przetwory mięsne dziedziczą tag gatunku.** Parówki z kurczaka mają `en:chickens`, czyli pozycja „kurczak” bez dodatkowych reguł przyjęłaby parówki. Zwykle mają też tag zdradzający przetworzenie (`en:prepared-meats`, `en:sausages`, `en:hams`, `en:smoked-fishes`, `en:canned-fishes`), ale nie zawsze: „Schab wędzony na wiśniowo” ma tylko `en:pork` i `en:pork-loin`, łosoś marynowany samo `en:salmons`.
3. **Kawałka mięsa nie ma w tagach.** Surowe filety z piersi kurczaka mają `en:chickens`, nie `en:chicken-breasts`. Mniej więcej połowa surowego mięsa i ryb nie ma żadnych tagów.
4. **Przetwory pomidorowe są rozróżnione:** `en:tomato-pastes` (koncentrat), `en:tomato-purees`, `en:ketchup`, `en:dried-tomatoes`. Ketchup i przecier mają jednak oba `en:tomato-sauces`, a wszystkie przetwory wspólne `en:tomatoes-and-their-products` — żadnego z tych węzłów nie wolno użyć jako „pomidora” ani „sosu pomidorowego”.
5. **Prefiks `en:` nie gwarantuje tagu z taksonomii:** `en:Dagligvarer`, `en:Groceries`. Filtrowanie musi iść po `categories.json`. Śmieci są też w alergenach (`pl:Żółtko jaja kurzego`) i zdarzają się tagi w innych językach (`ko:고추장`, `pl:Mrozonki warzywa`).
6. **Bez laktozy da się odczytać z kategorii:** `en:lactose-free-milk`, `en:lactose-free-yogurts`.
7. **`ingredients_analysis_tags` są słabe:** mleko `vegan-status-unknown`, majonez `maybe-vegetarian`, cukier `maybe-vegan`. Flagi diety produktu lepiej brać z pozycji słownika.
8. **Pudła na tagach łata nazwa:** ryż do sushi (tylko `pl:` tag), dwa makarony bez tagów, wiśnie bez tagów, fasolka z płytkim tagiem.

**Decyzja:** budować według planu z trzema zmianami:

- dopasowanie po nazwie to stała część rozpoznawania produktu, nie awaryjny fallback ([sekcja 15](#15-rozpoznawanie-produktu-kategoria-i-nazwa));
- słownik dostaje pola wykluczające (`excludeTags`, `excludeWords`), a mięso i ryby są w nim na poziomie gatunku ([sekcja 4](#4-krok-1--słownik-składników));
- dla mięsa i ryb aplikacja raz potwierdza rozpoznanie przy pierwszym skanie EAN-u i zapamiętuje odpowiedź.

## 4. Krok 1 — słownik składników

Docelowo 300–500 pozycji w `tools/recipes/data/vocabulary.json`:

```json
{
  "id": "en:mozzarella",
  "namePl": "mozzarella",
  "synonymsPl": ["ser mozzarella"],
  "formsPl": ["mozzarella", "mozzarelli", "mozzarellę", "mozzarellą"],
  "offTags": ["en:mozzarella"],
  "excludeTags": [],
  "excludeWords": [],
  "offIngredient": "en:mozzarella",
  "group": "nabiał",
  "staple": false,
  "perishable": true,
  "confirmOnScan": false,
  "diet": { "vegetarian": true, "vegan": false, "glutenFree": true, "lactoseFree": false }
}
```

Pozycja mięsna, po zmianach z kroku 0:

```json
{
  "id": "en:chickens",
  "namePl": "kurczak",
  "synonymsPl": ["filet z kurczaka", "pierś z kurczaka", "udko z kurczaka", "podudzie"],
  "formsPl": ["kurczak", "kurczaka", "kurczakiem", "kurczaku", "filet z kurczaka", "pierś z kurczaka", "udko z kurczaka", "podudzie z kurczaka"],
  "offTags": ["en:chickens"],
  "excludeTags": ["en:prepared-meats", "en:meat-preparations", "en:sausages", "en:hams", "en:canned-foods", "en:meals"],
  "excludeWords": ["parówki", "parówka", "kiełbasa", "wędzony", "wędzona", "pieczony", "pieczona", "grillowany", "panierowany", "nuggetsy", "w sosie", "pasztet"],
  "group": "mięso",
  "staple": false,
  "perishable": true,
  "confirmOnScan": true,
  "diet": { "vegetarian": false, "vegan": false, "glutenFree": true, "lactoseFree": true }
}
```

- `id` — tag kategorii OFF, główny klucz.
- `formsPl` — odmienione formy nazwy i synonimów (rzeczowniki, bez przymiotników). Generowane w potoku, nie w aplikacji (sekcja 15.2).
- `offTags` — tagi kategorii, które spełniają ten składnik. Zwykle jeden, równy `id`. Kilka, gdy taksonomia rozbija składnik na rozłączne gałęzie.
- `excludeTags` — jeśli produkt ma którykolwiek z tych tagów, pozycja nie jest spełniona, nawet gdy pasuje `offTags`. Odcina przetwory, które dziedziczą tag gatunku (parówki z kurczaka mają `en:chickens`).
- `excludeWords` — to samo dla nazwy produktu. Druga zapora, bo przetwory nie zawsze mają tag przetworzenia („Schab wędzony na wiśniowo” ma tylko `en:pork` i `en:pork-loin`).
- `confirmOnScan` — przy pierwszym skanie EAN-u aplikacja pyta, czy rozpoznanie jest dobre, i zapamiętuje odpowiedź. Dla mięsa i ryb, bo tam tagi nie odróżniają surowego od przetworzonego.
- `staple` — sól, pieprz, olej, woda, cukier, mąka. Nie liczą się jako braki.
- `perishable` — szybko się psuje; ranking premiuje przepisy zużywające takie produkty.
- `diet` — flagi, z których wylicza się dietę całego przepisu. Każda flaga to `true`, `false` albo `"maybe"`. `"maybe"` znaczy, że odpowiedź zależy od konkretnego produktu i kategoria jej nie rozstrzyga (ser: podpuszczka zwierzęca albo mikrobiologiczna; bulion: mięsny albo warzywny). Tam, gdzie OFF pisze `maybe` z ostrożności, a praktycznie każdy produkt jest po jednej stronie (cukier, dżem, ketchup), zostaje `true`/`false`.

Pola dodane przy budowie słownika (2026-12-10):

- `freeTags` — tagi spoza taksonomii, które OFF zapisuje produktom, bo dla składnika nie ma węzła (`ko:고추장`, `en:Gochujang`). Porównuje się je po normalizacji: bez prefiksu języka, akcentów i wielkości liter.
- `withinTags` — węzeł taksonomii, pod którym leży pozycja bez własnego węzła (gochujang ⊂ `en:hot-sauces`). Pozwala nazwie zawęzić pozycję ogólną z tagów (15.5). Takie pozycje mają `id` z prefiksem `pl:` (`pl:gochujang`, `pl:korzen-pietruszki`, `pl:lubczyk`) i puste `offTags`.
- `broaderThan` — świadoma decyzja, że pozycja ogólna obejmuje szczegółowe („ser” ⊃ mozzarella, „kasza” ⊃ gryczana). Bez niej walidator zgłasza relację przodek–potomek jako błąd.

**Jak go zbudować:**

1. **Kandydaci automatycznie.** Skrypt bierze węzły `en:` z `categories.json` i odrzuca oczywiste nie-składniki: dania gotowe, słodycze, napoje, węzły geograficzne (`en:milks-from-austria`) i marketingowe.
2. **Selekcja modelem.** Jedno lub kilka zapytań do dużego modelu z listą kandydatów pogrupowaną po gałęziach: „wybierz węzły na poziomie składnika kulinarnego używanego w kuchni domowej w Polsce, podaj `namePl` w liczbie pojedynczej, synonimy, grupę, flagi”. To mały koszt, a wymaga osądu, więc bierz najmocniejszy model.
3. **Uzupełnienie flag z OFF.** Gdzie da się połączyć z `ingredients.json` (Wikidata albo nazwa), weź `vegan`/`vegetarian`/`allergens` stamtąd i porównaj z odpowiedzią modelu. Rozbieżności idą do ręcznego przeglądu.
4. **Formy i wykluczenia.** Osobne zapytanie do modelu na grupę: odmiany `formsPl` oraz propozycje `excludeTags` i `excludeWords`. Formy można też wygenerować analizatorem morfologicznym (np. Morfeusz 2 — licencję słownika sprawdź przed użyciem) i porównać z odpowiedzią modelu.
5. **Przegląd ręczny całości.** 400 pozycji to godzina czytania. Słownik jest fundamentem; błąd tutaj powiela się w tysiącach przepisów.

**Mięso i ryby na poziomie gatunku.** Pozycje to kurczak, indyk, wieprzowina, wołowina, łosoś, dorsz itd. — tyle odczytuje się z tagów. Kawałek (pierś, udko, schab, karkówka) nie jest osobną pozycją: przepis na „pierś z kurczaka” wymaga „kurczaka”, a pierś trafia do `note`. Wyjątki tylko tam, gdzie kawałek zmienia danie i da się go wiarygodnie odczytać z nazwy (np. mięso mielone).

**Decyzja (2026-12-10):** mięso mielone, wątróbka (drobiowa, wieprzowa, wołowa), żołądki i boczek surowy to osobne pozycje, a pozycje gatunkowe **wykluczają** ich tagi w `excludeTags`, zamiast być ich przodkiem. Paczka mielonego z kurczaka nie spełnia przepisu na kurczaka, bo z mielonego nie zrobi się dania z fileta. Wędliny i przetwory rybne (boczek wędzony, kiełbasa, parówka, kabanosy, szynka, tuńczyk z puszki, śledź, łosoś wędzony) mają osobną grupę „wędliny i przetwory”, bez `confirmOnScan`.

**Sery.** Większość serów ma w OFF tylko `en:cheeses`. Pozycja ogólna „ser” jest bezpieczna; pozycje szczegółowe (mozzarella, feta, twaróg, serek kremowy) trzymaj tam, gdzie tag szczegółowy istnieje albo nazwa jednoznacznie go wskazuje.

**Walidator słownika** (uruchamiany przy każdej zmianie):

- każdy tag z `offTags` istnieje w `categories.json`;
- brak duplikatów `namePl`;
- dla każdej pozycji wypisz liczbę potomków w taksonomii — bardzo szerokie węzły (setki potomków) to sygnał, że pozycja jest zbyt ogólna;
- żadna pozycja nie jest przodkiem innej bez świadomej decyzji (patrz niżej);
- każdy tag z `excludeTags` istnieje w `categories.json`;
- dla grup mięso, ryby, warzywa i owoce: jeśli wśród potomków węzła z `offTags` są gałęzie przetworów (`en:prepared-meats`, `en:smoked-fishes`, `en:canned-…`, `en:tomatoes-and-their-products` itp.), pozycja musi je mieć w `excludeTags`;
- żadne `formsPl` nie powtarza się w dwóch pozycjach (inaczej dopasowanie po nazwie jest niejednoznaczne);
- wypisz listę **węzłów niejednoznacznych** — węzłów taksonomii, pod którymi leży więcej niż jedna pozycja słownika (`en:cheeses`, `en:meats`, `en:frozen-vegetables`, `en:hot-sauces`…). Używa jej kaskada z sekcji 15.

**Stan (2026-12-10):** szkic gotowy, przed przeglądem ręcznym — 335 pozycji w `tools/recipes/data/vocabulary.json`. Potok, walidator (`npm run validate:vocab`) i pomiar pokrycia (`npm run vocab:coverage`) są w `tools/recipes/`. Na 34 składnikach z 17.1 same tagi trafiają w 27 (79%), tagi z nazwą w 34 — ta druga liczba jest zawyżona, bo formy pisano znając próbkę. Otwarte decyzje: `tools/recipes/notes/review-todo.md`; pomiar: `tools/recipes/notes/vocabulary-coverage.md`. Punktowe zmiany słownika idą przez pliki w `tools/recipes/data/changes/` i polecenie `upsert`, żeby został ślad decyzji.

**Granulacja.** Produkt „mozzarella” ma w tagach i `en:mozzarella`, i `en:cheeses`, więc spełnia obie pozycje. Działa to w jedną stronę: przepis wymagający mozzarelli nie zostanie spełniony przez dowolny ser. Trzymaj w słowniku pozycję ogólną („ser żółty”) i szczegółową („mozzarella”) tylko tam, gdzie rozróżnienie zmienia danie.

## 5. Krok 2 — lista dań

Prośba „wygeneruj 3000 przepisów” daje powtórki i losowy dobór. Najpierw powstają same tytuły, sterowane siatką.

**Siatka:** składnik-kotwica × typ posiłku.

- Kotwice to ok. 150 pozycji słownika, które nie są `staple` (mięsa, ryby, warzywa, nabiał, kasze, strączki).
- Typy posiłku: śniadanie, obiad, kolacja, przekąska lub deser. Pomijaj komórki bez sensu.
- Na komórkę 6–10 tytułów. Daje to 4–5 tys. tytułów przed deduplikacją.

**Ograniczenia w prompcie** (to one decydują o użyteczności zbioru):

- mniej więcej połowa dań z kuchni polskiej i domowej, reszta z popularnych kuchni świata;
- najwyżej 8 wymaganych składników spoza `staple` na danie (opcjonalne liczą się tylko do limitu 12);
- udział dań wegetariańskich i wegańskich ustalony z góry (np. 30% i 10%);
- dania możliwe w zwykłej kuchni, bez specjalistycznego sprzętu.

**Wynik jednego dania** (`dishes.jsonl`):

```json
{"id": "makaron-pomidory-mozzarella", "titlePl": "Makaron z pomidorami i mozzarellą",
 "titleEn": "Pasta with tomatoes and mozzarella", "anchor": "en:mozzarella",
 "meal": "obiad", "cuisine": "włoska", "classic": false}
```

`titleEn` i `classic` przydają się przy szukaniu zdjęć (krok 5). `id` to ASCII-slug, bo posłuży jako `custom_id` w batchu.

**Deduplikacja:** najpierw po znormalizowanym tytule, potem jedno zapytanie do modelu na każdą kotwicę: „scal dania, które są tym samym pod inną nazwą”.

## 6. Krok 3 — generowanie przepisów

Jedno danie to jedno zapytanie ze structured output. Model dostaje słownik w prompcie systemowym i dane dania w wiadomości.

**Schemat przepisu:**

```ts
const Recipe = z.object({
  title: z.string(),
  servings: z.number(),
  timeMin: z.number(),
  advanceHours: z.number().nullable(),  // namaczanie, marynowanie przez noc; poza timeMin
  difficulty: z.enum(["łatwe", "średnie", "trudne"]),
  ingredients: z.array(z.object({
    id: z.enum(vocabularyIds),          // tylko pozycje słownika
    qty: z.number().nullable(),
    unit: z.enum(["g", "ml", "szt", "łyżka", "łyżeczka", "szczypta"]).nullable(),
    required: z.boolean(),
    substitutes: z.array(z.enum(vocabularyIds)),
    note: z.string().nullable(),        // „drobno posiekana”
  })),
  steps: z.array(z.string()),
});
```

Enum z identyfikatorami gwarantuje, że model nie wymyśli składnika spoza słownika. Jeśli API odrzuci schemat z kilkuset wartościami jako zbyt złożony, zamień `z.enum` na `z.string()` i sprawdzaj identyfikatory w walidatorze (krok 4), ponawiając nieudane.

**Batch API** (połowa ceny, wynik zwykle w ciągu godziny):

```ts
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";

const client = new Anthropic(); // czyta ANTHROPIC_API_KEY

const batch = await client.messages.batches.create({
  requests: dishes.map((dish) => ({
    custom_id: dish.id,
    params: {
      model: "claude-opus-5-5",
      max_tokens: 16000,
      output_config: { effort: "medium", format: zodOutputFormat(Recipe) },
      system: [{ type: "text", text: SYSTEM_PROMPT_WITH_VOCABULARY,
                 cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: JSON.stringify(dish) }],
    },
  })),
});
// zapisz batch.id do pliku; potem: retrieve() aż processing_status === "ended",
// results() → dla "succeeded" weź blok tekstowy, JSON.parse, Recipe.parse
```

Uwagi do tego wywołania:

- Wyniki przychodzą w dowolnej kolejności — łącz po `custom_id`.
- Sprawdzaj `stop_reason`: `max_tokens` oznacza ucięty JSON, `refusal` brak odpowiedzi. Oba przypadki idą do ponowienia.
- Nie ustawiaj `temperature` — aktualne modele Claude odrzucają ten parametr. Różnorodność bierze się z siatki dań, nie z losowości.
- Jeden batch mieści do 100 000 zapytań, więc cały zbiór wchodzi w jeden.

**Treść promptu systemowego** (stała, żeby działał cache):

- rola: autor przepisów dla polskiej kuchni domowej;
- słownik jako lista `id — namePl`;
- zasady: każdy składnik użyty w krokach musi być na liście składników; `staple` też się wpisuje; mięso i jaja z bezpieczną obróbką termiczną; kroki krótkie, po polsku, bez nazw marek;
- `required: false` tylko dla dodatków, bez których danie nadal jest tym daniem.

**Zawsze zacznij od pilota:** 50 dań, przeczytaj wszystkie wyniki, popraw prompt, dopiero potem całość.

## 7. Krok 4 — walidacja

Trzy warstwy, od najtańszej.

**Automatyczna (kod, każdy przepis):**

- schemat się parsuje, wszystkie `id` są w słowniku;
- 3–12 składników (bez soli, pieprzu, wody, oleju i oliwy), co najmniej 2 kroki, `timeMin` w rozsądnym zakresie;
- kotwica dania jest wśród składników wymaganych;
- nazwy składników spoza listy nie pojawiają się w krokach (szukanie `namePl` i synonimów całego słownika w tekście kroków);
- deduplikacja: indeks Jaccarda na zbiorach wymaganych składników; pary powyżej ~0,8 trafiają do ostrzeżeń, a o scaleniu decyduje człowiek.

**Flagi dietetyczne liczone, nie deklarowane, trójstanowe:** dla każdej flagi przepis ma `true`, gdy wszystkie wymagane składniki mają `true`; `false`, gdy którykolwiek ma `false`; w pozostałych przypadkach `"maybe"` (np. sałatka z fetą: wegetariańska „maybe”, bo feta bywa z podpuszczką zwierzęcą). Aplikacja pokazuje „maybe” jako „sprawdź etykietę”. Model nie ustawia tych flag wcale. Gdy składnik opcjonalny zmienia wynik, aplikacja pokazuje o tym uwagę.

**Drugi model jako recenzent:** inny dostawca (masz Gemini) ocenia każdy przepis według rubryki: czy proporcje są sensowne, czy kroki da się wykonać w podanej kolejności, czy czas jest realny, czy obróbka mięsa jest bezpieczna. Inny model popełnia inne błędy, więc wyłapuje to, czego autor nie widzi. Przepisy z negatywną oceną idą do ponownego wygenerowania albo do kosza.

**Człowiek:** losowe 100 przepisów plus wszystkie oflagowane. Kilka warto ugotować.

**Test użyteczności zbioru** (najważniejsza metryka): weź 5–10 prawdziwych spiżarni zespołu i policz, ile przepisów ma pokryte co najmniej 80% wymaganych składników. Jeśli przy 30 produktach w domu wychodzi kilka propozycji, zbiór jest zbyt wymyślny — zaostrz limit składników w kroku 2 i wygeneruj brakujące komórki siatki.

## 8. Krok 5 — zdjęcia

**Scrapowanie zdjęć z serwisów kulinarnych lub wyszukiwarki grafiki odpada**, także jednorazowe. Zdjęcia są chronione prawem autorskim, a rozprowadzanie ich w aplikacji jest naruszeniem niezależnie od tego, ile razy je pobrano. W repozytorium GPL i w sklepach z aplikacjami to realne ryzyko usunięcia.

Legalne źródła:

| Źródło | Licencja | Pokrycie | Uwagi |
| --- | --- | --- | --- |
| Wikimedia Commons | głównie CC BY-SA, część CC0 | dobre dla dań klasycznych, słabe dla wymyślonych | wymaga podania autora i licencji; API zwraca te dane |
| Generowanie modelem obrazu (np. Gemini) | według regulaminu dostawcy | każde danie | spójny styl, zdjęcie odpowiada przepisowi; trzeba przejrzeć wyniki |
| Stocki z API (Pixabay, Pexels, Unsplash) | własne licencje serwisów | średnie | każdy ma warunki API (atrybucja, hotlinking, zakaz budowy konkurencyjnej kolekcji); F-Droid może uznać to za niewolne zasoby |
| Ilustracja zastępcza per typ dania | własna | 100% | potrzebna zawsze jako fallback |

**Rekomendacja:** ilustracje zastępcze od początku, Commons dla dań z `classic: true`, generowanie dla reszty jako drugi etap. Przed użyciem stocków i generatora przeczytaj aktualne warunki — nie weryfikowałem ich na dziś.

**Potok dla Commons** (sprawdzony: zapytanie o „pierogi ruskie” zwróciło trzy zdjęcia CC BY-SA 4.0 z autorem):

```
https://commons.wikimedia.org/w/api.php?action=query&format=json
  &generator=search&gsrsearch=<titlePl lub titleEn>&gsrnamespace=6&gsrlimit=5
  &prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=640
  &iiextmetadatafilter=LicenseShortName|Artist|AttributionRequired|LicenseUrl
```

1. Szukaj po `titlePl`, potem po `titleEn`. Odrzuć licencje spoza listy dozwolonych (CC0, CC BY, CC BY-SA, domena publiczna).
2. **Weryfikacja modelem wizyjnym:** „czy to zdjęcie przedstawia gotowe danie X, na talerzu, nadające się na ilustrację przepisu? tak/nie”. Wyszukiwarka Commons zwraca też zdjęcia restauracji, składników i tablic.
3. Pobierz miniaturę, przekonwertuj do WebP 640 px (ok. 40 KB).
4. Zapisz atrybucję w `images.jsonl`: plik, autor, licencja, adres strony pliku.
5. Ustaw `User-Agent` z kontaktem i rób przerwy między zapytaniami.

Atrybucja musi być widoczna w aplikacji (podpis pod zdjęciem lub ekran „Źródła zdjęć”) i dopisana do [third-party-notices.md](../../docs/third-party-notices.md). Licencja SA dotyczy samego zdjęcia i jego przeróbek, nie kodu aplikacji.

**Dystrybucja.** 3000 zdjęć po 40 KB to ok. 120 MB, więc nie do paczki. Dwa warianty:

- **Pobieranie na żądanie** z własnego statycznego hostingu (np. GitHub Releases lub Pages) z cache na dysku. Serwer widzi wtedy, które zdjęcie pobrano — drobny, ale realny wyjątek od NFR-02.
- **Jednorazowa paczka** „Pobierz zdjęcia przepisów (120 MB)” w ustawieniach. Zgodne z NFR-02 w pełni.

W obu wariantach przepis bez pobranego zdjęcia pokazuje ilustrację zastępczą.

## 9. Krok 6 — integracja w aplikacji

Robić po PR 3 i PR 4 migracji (expo-sqlite i wersjonowany schemat).

**Skan produktu:**

- `OFF_MINIMUM_FIELDS` w [OpenFoodFactsClient.ts](../infrastructure/OpenFoodFactsClient.ts) rozszerzyć o `categories_tags,ingredients_analysis_tags,allergens_tags,ingredients_tags,additives_tags,product_name_pl,lang`. Skład i dodatki służą do odróżniania surowego od przetworzonego (15.8), a nazwa polska i język do dopasowania po nazwie (15.9).
- Dziś `mapProduct` bierze pierwszy element tekstowego `categories`. Zapisuj zamiast tego pełną listę `categories_tags` (kolumna z JSON-em w `product_definitions`), przefiltrowaną do tagów istniejących w `categories.json` (kiedy i jak filtrować — zob. uwagę o `freeTags` niżej). Sam prefiks `en:` nie wystarczy — krok 0 znalazł `en:Dagligvarer` i `en:Groceries`. Zbiór dozwolonych tagów (identyfikatory z taksonomii) idzie do aplikacji razem z paczką przepisów.
  - **Uwaga na `freeTags` (2026-12-11).** Słownik dopasowuje część pozycji po tagach spoza taksonomii (`freeTags`, np. `ko:고추장`, `en:Gochujang` dla gochujangu), porównywanych po normalizacji: bez prefiksu języka, akcentów i wielkości liter. Filtr do samych identyfikatorów z `categories.json` usunąłby je przed rozpoznaniem i gochujang przestałby być rozpoznawany. Ponowna kanonizacja z 15.9 (mapa `tag spoza taksonomii → tag kanoniczny`) też potrzebuje oryginalnego tekstu tagu. Dwie możliwości:
    1. **Zapisywać tagi bez filtra, filtrować przy rozpoznaniu** — zalecane. Kolumna przechowuje to, co zwrócił OFF, a kaskada dzieli tagi na taksonomiczne (zbiór z paczki), pasujące do `freeTags` (po normalizacji) i resztę (mapa z 15.9, potem tekst tagu jako nazwa). Nowa wersja słownika lub taksonomii działa też dla produktów zeskanowanych wcześniej, bez ponownego pobierania z OFF.
    2. Filtrować przy zapisie zbiorem „taksonomia + znormalizowane `freeTags` + klucze mapy z 15.9”. Prostsza kolumna, ale każda zmiana słownika wymaga ponownego pobrania tagów dla zapisanych EAN-ów.
  - Stan (2026-12-11): `OFF_MINIMUM_FIELDS` jest rozszerzone, `mapProduct` zwraca pełne, nieprzefiltrowane listy tagów (`off` w `ScannedProductDefinition`), `filterTaxonomyTags` w `domain/offTags.ts` przyjmuje zbiór dozwolonych tagów z zewnątrz, a migracja 002 dodała kolumny `categories_tags`, `vocabulary_ids` i `vocabulary_source`. Zapisu tagów ani kaskady jeszcze nie ma.
- Wynik rozpoznania zapisuj jako `vocabulary_ids` (JSON) i `vocabulary_source` (`user` / `ean-table` / `tags` / `name`) w `product_definitions`. Kaskadę opisuje [sekcja 15](#15-rozpoznawanie-produktu-kategoria-i-nazwa). Poprawka użytkownika nadpisuje wynik na stałe dla tego EAN-u.
- Flagi diety produktu bierz z rozpoznanych pozycji słownika (`diet`, trójstanowe), a `ingredients_analysis_tags` tylko jako uzupełnienie — także do rozstrzygnięcia `"maybe"` z pozycji, gdy dla konkretnego produktu OFF podaje `en:vegetarian` albo `en:non-vegetarian`: w kroku 0 mleko miało `vegan-status-unknown`, a majonez `maybe-vegetarian`. `is_gluten_free` z braku `en:gluten` w `allergens_tags` (po odfiltrowaniu tagów spoza taksonomii alergenów). `is_lactose_free` z tagów kategorii `en:lactose-free-…` — alergen mleka tego nie rozstrzyga, bo mleko bez laktozy nadal go ma.

**Produkty generyczne** (bez EAN): przy dodawaniu użytkownik wybiera pozycję ze słownika. `namePl` daje jednocześnie podpowiedzi nazw i nazwę kanoniczną. Ta sama ścieżka obsługuje mięso i ryby z lady.

**Dane przepisów:** osobny plik tylko do odczytu, podmieniany w całości przy nowej wersji zbioru. Dane użytkownika zostają w głównej bazie, więc aktualizacja przepisów nie wymaga migracji. Sposób dołączenia gotowej bazy w `expo-sqlite` sprawdź w dokumentacji po PR 3; prostszą alternatywą jest JSON w zasobach ładowany do pamięci (kilka MB).

```sql
CREATE TABLE recipes (id TEXT PRIMARY KEY, title TEXT, meal TEXT, time_min INTEGER,
  difficulty TEXT, servings INTEGER, is_vegetarian INTEGER, is_vegan INTEGER,
  is_gluten_free INTEGER, is_lactose_free INTEGER, steps_json TEXT);
-- is_*: 1 = tak, 0 = nie, 2 = zależy od produktu („maybe” ze słownika)
CREATE TABLE recipe_ingredients (recipe_id TEXT, ingredient_id TEXT, required INTEGER,
  qty REAL, unit TEXT, note TEXT, substitutes_json TEXT);
CREATE INDEX idx_recipe_ingredients_ingredient ON recipe_ingredients(ingredient_id);
```

**Dopasowanie** jako czysta funkcja w `domain/`, testowana w `tests/` bez bazy:

1. Dla każdego produktu w spiżarni: zapisane przy skanie `vocabulary_ids` (sekcja 15). Dopasowanie nie liczy rozpoznania od nowa — dzięki temu poprawki użytkownika działają, a funkcja dopasowania zostaje prosta.
2. Suma tych zbiorów plus wszystkie `staple` to „mam w domu”.
3. Dla każdego przepisu: wymagany składnik jest spełniony, gdy on sam lub któryś z `substitutes` jest w „mam w domu”.
4. Wynik:

```
score = pokrycie_wymaganych
      + 0.3 × udział składników z terminem ≤ 3 dni
      − 0.15 × liczba braków
```

Wagi są punktem startowym do strojenia na prawdziwych spiżarniach. Lista pokazuje przepisy z najwyżej dwoma brakami, a braki mają przycisk „dodaj do listy zakupów”.

## 10. Automatyzacja

**Układ katalogów** (osobny pakiet, żeby zależności potoku nie trafiły do aplikacji):

```
tools/recipes/
  package.json            @anthropic-ai/sdk, zod, sharp, tsx
  src/
    00-coverage.ts        krok 0
    01-fetch-taxonomy.ts
    02-vocabulary.ts      kandydaci + walidator słownika
    02b-name-index.ts     tabela słów z produktów OFF (sekcja 15.3)
    02c-ean-table.ts      opcjonalnie: tabela EAN → słownik (sekcja 15.4)
    02d-classifier.ts     opcjonalnie: klasyfikator n-gramowy (sekcja 15.10)
    products/             własna baza definicji (sekcja 16)
      import-off.ts       zrzut OFF → off_raw
      queue.ts            kolejka priorytetów
      crawl.ts            agent: submit / collect batcha
      review.ts           próbka i konflikty do przeglądu
    03-dishes.ts
    04-recipes.ts         submit / collect batcha
    05-validate.ts
    06-images.ts
    07-build.ts           → src/assets/recipes/
  data/                   commitowane: vocabulary.json, dishes.jsonl, recipes.jsonl, images.jsonl,
                          name-index.json, products.jsonl
  .cache/                 w .gitignore: taksonomie, surowe wyniki batchy
```

Zasady, które oszczędzają pieniądze i nerwy:

- **Każdy etap czyta i pisze JSONL z kluczem `id`** i przetwarza tylko brakujące rekordy. Ponowne uruchomienie po błędzie nic nie dubluje.
- **Pliki pośrednie są w repo.** Zmiana promptu to diff w `recipes.jsonl`, który da się przejrzeć w PR.
- **Surowe odpowiedzi modeli zapisuj** w `.cache/` — walidator można wtedy poprawiać bez ponownego płacenia.
- **Prompty jako pliki** obok skryptów, wersjonowane razem z danymi.

**Które narzędzie do czego:**

| Narzędzie | Zastosowanie |
| --- | --- |
| Claude API (Batch) | masowe generowanie przepisów; selekcja słownika; lista dań |
| Claude Code | pisanie skryptów potoku; małe etapy bez klucza API przez `claude -p --output-format json --json-schema '<schemat>'` |
| Gemini | recenzent przepisów (krok 4); weryfikacja i generowanie zdjęć |
| Cursor | praca nad kodem aplikacji: skan, schemat, dopasowanie, ekrany |

Subskrypcja Claude nie obejmuje API — klucz i rozliczenie za tokeny zakłada się osobno w konsoli Anthropic. Bez klucza całość da się przepchnąć przez `claude -p` w pętli (po kilka dań na wywołanie), ale ograniczają to limity subskrypcji i potrwa to dni zamiast godziny. Ten i inne warianty bez płatnego API opisuje [sekcja 11](#11-tańsze-i-darmowe-warianty-generowania).

**Szacunek kosztu** dla 3000 przepisów, jedno danie na zapytanie, ok. 6 tys. tokenów wejścia (słownik) i 1–1,5 tys. wyjścia, ceny z listopada 2026, batch −50%:

| Model | Cena wejście / wyjście za 1 mln | Szacunek w batchu |
| --- | --- | --- |
| `claude-opus-5-5` | 4 USD / 20 USD | 50–80 USD |
| `claude-sonnet-5-5` | 2 USD / 10 USD | 25–40 USD |
| `claude-haiku-5-5` | 0,10 USD / 0,50 USD | 2–4 USD |

To rząd wielkości, nie wycena: zależy od długości słownika i tego, ile model „myśli”. Cache promptu systemowego i grupowanie kilku dań w jednym zapytaniu obniżają koszt wejścia. Zacznij od najmocniejszego modelu na pilocie 50 dań i zejdź niżej tylko wtedy, gdy porównanie jakości na tej samej próbce na to pozwala. Słownik i listę dań rób zawsze najmocniejszym — to kilkadziesiąt zapytań.

## 11. Tańsze i darmowe warianty generowania

Potok jest tak zbudowany, że generator da się podmienić: etap 04 dostaje `dishes.jsonl`, oddaje `recipes.jsonl`, a walidator (krok 4) nie wie, skąd przepis pochodzi. Wystarczy jedna funkcja `generateRecipes(dishes) → Recipe[]` z wymiennym zapleczem.

Dwie rzeczy na start:

- **Najtańsza płatna opcja jest już prawie darmowa.** Haiku 5.5 w batchu to według szacunku z sekcji 10 ok. 2–4 USD za cały zbiór. Warianty darmowe oszczędzają więc głównie zakładanie rozliczeń, a kosztują czas.
- **Słabszy generator wymaga mocniejszej kontroli.** Każdy wariant porównuj na tych samych 50 daniach pilota i przepuść przez ten sam walidator oraz recenzenta.

Limity i cenniki poniżej zmieniają się co kilka miesięcy, a źródła, które znalazłem 2026-11-17, to głównie blogi i wzajemnie sobie przeczą. Przed użyciem sprawdź stronę limitów u dostawcy.

### Porównanie

| Wariant | Koszt | Czas na 3000 przepisów | Wymuszenie schematu | Główne ryzyko |
| --- | --- | --- | --- | --- |
| A. Agent w subskrypcji (Claude Code, Cursor) | 0 ponad abonament | kilka dni w porcjach | przez walidator; `claude -p --json-schema` | limity abonamentu |
| B. Ręczne wklejanie do czatu | 0 ponad abonament | ok. 120 wiadomości | tylko walidator | żmudne, łatwo o pomyłkę przy kopiowaniu |
| C. Darmowy poziom Gemini API | 0 | dni do tygodni, zależnie od limitu dziennego | tak (schemat odpowiedzi) | limit dzienny bywał obcinany |
| D. Chińskie API (GLM, DeepSeek, Qwen) | 0 do kilku USD | godziny | zwykle tryb JSON | jakość polszczyzny niesprawdzona |
| E. Agregatory i inne darmowe poziomy | 0 do 10 USD | dni | zależnie od modelu | niskie limity dzienne |
| F. Model lokalny | prąd | godziny do 1–2 dób, zależnie od sprzętu | tak (gramatyka) | jakość zależy od tego, jak duży model się mieści |

### A. Agent w subskrypcji — rekomendowany wariant bez API

Zamiast wklejać cokolwiek ręcznie, każ agentowi pracować na plikach w repo. Abonament już to pokrywa.

Polecenie dla Claude Code albo agenta w Cursorze, powtarzane aż do wyczerpania listy:

```
Przeczytaj tools/recipes/prompts/recipe.md i tools/recipes/data/vocabulary.json.
Weź 40 kolejnych dań z dishes.jsonl, które nie mają jeszcze wpisu w recipes.jsonl.
Dla każdego dopisz jeden wiersz do recipes.jsonl zgodny ze schematem.
Na koniec uruchom `npm run validate` i popraw wiersze, które nie przechodzą.
```

Wersja bez pilnowania, w pętli powłoki:

```bash
while npx tsx src/has-missing.ts; do
  claude -p "$(cat prompts/agent-batch.md)" --allowedTools "Read,Edit,Bash(npm run validate)"
done
```

- Porcja 30–50 dań na jedno uruchomienie; przy większych jakość końcówki spada.
- Walidator w pętli jest obowiązkowy, bo agent nie ma tu twardo wymuszonego schematu.
- Po trafieniu w limit abonamentu pętla po prostu czeka do odnowienia. Etap jest wznawialny, więc nic nie przepada.
- Słownik i listę dań (kilkadziesiąt zapytań) zrób tą drogą zawsze, niezależnie od tego, czym powstaną przepisy.

### B. Ręczne wklejanie do czatu

Działa w Claude, Gemini i każdym innym czacie, za który już płacisz.

1. Załóż projekt (Claude) albo Gem (Gemini) z instrukcją z `prompts/recipe.md` i załączonym `vocabulary.json`.
2. Skrypt `next-chunk.ts` wypisuje 25 kolejnych dań jako JSONL — wklejasz je jako wiadomość.
3. Odpowiedź (blok JSONL) zapisujesz do `inbox/chunk-017.jsonl`.
4. `npm run ingest` waliduje plik, dopisuje poprawne wiersze do `recipes.jsonl`, a odrzucone wraca do kolejki.

3000 dań to ok. 120 wiadomości. Wykonalne w kilka wieczorów, ale wariant A robi to samo bez kopiowania.

### C. Darmowy poziom Gemini API

- Istnieje i obsługuje odpowiedź według schematu JSON, więc enum identyfikatorów da się wymusić.
- Limit dzienny zależy od modelu i był kilkukrotnie zmieniany: źródła podają od ok. 20 do kilkuset zapytań dziennie, a w grudniu 2025 część modeli Flash obcięto z 250 do 20. Aktualną wartość pokazuje panel limitów w AI Studio.
- Sposób na niski limit: **10–20 dań w jednym zapytaniu**. 3000 dań to wtedy 150–300 zapytań.
- Skrypt powinien obsługiwać błąd 429 przez zakończenie pracy i wznowienie następnego dnia.
- Na darmowym poziomie Google może używać przesłanych treści do ulepszania produktów. Przy przepisach to bez znaczenia; nie wysyłaj tą drogą niczego prywatnego.

Gemini jest w planie recenzentem (krok 4). Jeśli zostanie też generatorem, recenzję powinien robić inny model, np. Claude w subskrypcji.

### D. Chińskie API

- **Zhipu GLM (Z.ai):** modele z serii Flash są według kilku źródeł całkowicie darmowe.
- **DeepSeek:** płatny, ale rzędu 0,3–0,4 USD za milion tokenów, czyli cały zbiór za kilka dolarów.
- **Qwen (Alibaba Model Studio):** darmowa pula tokenów dla nowych kont, według jednego źródła 1 mln tokenów na model przez 90 dni.

Wszystkie trzy wystawiają interfejs zgodny z OpenAI, więc wystarczy jeden klient z wymienianym adresem i kluczem.

Zastrzeżenia: nie sprawdzałem jakości polszczyzny ani znajomości polskiej kuchni w tych modelach — pilot to rozstrzygnie. Rejestracja bywa utrudniona spoza Chin (wybieraj wersje międzynarodowe serwisów). Dane trafiają na serwery w Chinach, co przy przepisach nie jest problemem.

### E. Agregatory i inne darmowe poziomy

- **OpenRouter, modele `:free`:** ok. 50 zapytań dziennie; po jednorazowym doładowaniu konta za 10 USD limit rośnie do 1000 dziennie. Przy 10 daniach na zapytanie to cały zbiór w jeden dzień.
- **Groq, Cerebras, Mistral:** mają darmowe poziomy, ale podawane limity są niespójne między źródłami. Traktuj jako rezerwę.

### F. Model lokalny

O tym, jaki model wejdzie, decyduje pamięć karty graficznej. Orientacyjnie, dla kwantyzacji Q4 (model ma się mieścić w VRAM w całości; zrzucanie warstw na CPU wyraźnie spowalnia):

| VRAM | Wielkość modelu | Czego się spodziewać |
| --- | --- | --- |
| 8 GB | 7–9 mld parametrów | poprawny JSON, częste błędy w proporcjach i kolejności kroków |
| 12–16 GB | 11–14 mld | tu mieści się Bielik 11B; sensowne minimum dla polskiego tekstu |
| 24 GB | 27–32 mld | wyraźnie lepszy osąd kulinarny; realna alternatywa dla tanich modeli w chmurze |
| 48 GB i więcej, lub kilka kart | ok. 70 mld | jakość bliska średnim modelom chmurowym |

Progi są przybliżone: zależą od kwantyzacji i długości kontekstu, a słownik w prompcie zajmuje kilka tysięcy tokenów. Na Macu z pamięcią współdzieloną rolę VRAM pełni RAM.

- **Kandydaci:** Bielik (polski model SpeakLeash, dostępny w Ollama; licencję aktualnej wersji sprawdź na karcie modelu) oraz otwarte modele wielojęzyczne z rodzin Gemma, Qwen i Mistral w największym wariancie, jaki się mieści. Polski model nie musi wygrać z większym wielojęzycznym — rozstrzyga pilot na 50 daniach.
- **Wymuszenie schematu:** Ollama przyjmuje schemat JSON w polu `format` i egzekwuje go gramatyką, więc identyfikatory spoza słownika są niemożliwe także lokalnie. To samo potrafi `llama.cpp` i vLLM.
- **Przepustowość:** jeśli karta ma zapas pamięci, vLLM albo `llama-server` z kilkoma równoległymi slotami przetworzy kilka dań naraz i skróci czas kilkukrotnie.
- **Szacunek czasu:** 3000 przepisów po ok. 900 tokenów to 2,7 mln tokenów. Przy 30 tokenach na sekundę i jednym strumieniu wychodzi ok. 25 godzin. To szacunek, nie pomiar — zmierz prędkość na pilocie.

```bash
ollama pull SpeakLeash/bielik-11b-v3.0-instruct:Q4_K_M
# potem zapytania na http://localhost:11434/api/chat z polem "format": <schemat JSON przepisu>
```

Wariant lokalny ma dwie realne zalety: zerowy koszt krańcowy, więc można generować z nadmiarem i wyrzucać słabe wyniki, oraz potok odtwarzalny bez żadnej usługi zewnętrznej, co pasuje do charakteru projektu. Recenzentem (krok 4) niech mimo to będzie duży model w chmurze, bo to on wyłapuje błędy, których mały model nie widzi u siebie.

Dla porównania: laptop z RTX 4060 (8 GB VRAM, 16 GB RAM) trafia w pierwszy wiersz tabeli i nadaje się co najwyżej do prób.

### Jak to złożyć

Podział pracy, który daje najwięcej za najmniej:

| Etap | Liczba zapytań | Czym |
| --- | --- | --- |
| Słownik, lista dań | dziesiątki | najmocniejszy model w subskrypcji (wariant A) |
| Przepisy | tysiące | wariant A w porcjach albo Haiku 5.5 w batchu za kilka dolarów |
| Recenzja | tysiące krótkich | model innego dostawcy: darmowy poziom Gemini z wieloma przepisami w zapytaniu |
| Przegląd próbki | 100 przepisów | człowiek |

Jakość zbioru zależy głównie od słownika, listy dań i walidacji. Samo pisanie przepisów to najmniej wymagająca część, więc to tam warto oszczędzać.

## 12. Licencje

- **Własne przepisy:** wygenerowany zbiór możecie licencjonować sami. Dla spójności z GPL-3 aplikacji i danymi OFF sensowny wybór to CC BY-SA 4.0 albo ODbL; decyzja należy do wszystkich współautorów.
- **Taksonomia i dane OFF:** licencja ODbL (objaśnienie niżej). Słownik, tabela słów, tabela EAN i własna baza definicji (sekcja 16) są bazami pochodnymi — dopisz atrybucję do [third-party-notices.md](../../docs/third-party-notices.md), udostępnij je na ODbL i sprawdź warunki przed publikacją.

### Co to jest ODbL

**Open Database License** (ODbL 1.0) to licencja dla baz danych od Open Data Commons — odpowiednik CC BY-SA, tylko dla baz zamiast utworów. Używa jej m.in. Open Food Facts i OpenStreetMap. Poniżej zarys, nie porada prawna.

**Co wolno:** kopiować, rozprowadzać i używać bazy, tworzyć z niej nowe bazy i produkty, także komercyjnie.

**Trzy warunki:**

1. **Atrybucja.** Przy publicznym użyciu bazy albo czegoś z niej zrobionego trzeba podać, skąd dane pochodzą i że są na ODbL.
2. **Udostępnianie na tych samych zasadach (share-alike).** Jeśli publicznie używasz zmienionej wersji bazy albo rzeczy z niej wytworzonych, musisz tę zmienioną bazę zaoferować na ODbL.
3. **Otwartość.** Jeśli rozprowadzasz bazę w formie technicznie zablokowanej (np. zaszyfrowanej), musisz udostępnić też wersję bez blokady.

**Kluczowe rozróżnienie: baza pochodna a „utwór wytworzony” (Produced Work):**

| Pojęcie | Co to jest | Przykład w projekcie | Wymagania |
| --- | --- | --- | --- |
| Baza pochodna (Derivative Database) | zmieniona, przefiltrowana albo rozszerzona wersja danych | słownik z `offTags`, `name-index.json`, tabela EAN, `products.jsonl` | ODbL dla tej bazy + atrybucja |
| Utwór wytworzony (Produced Work) | coś zrobionego z danych, co samo nie jest bazą: obraz, tekst, ekran | ekran z nazwą i kategorią produktu | atrybucja; utwór może mieć własną licencję, ale bazę pochodną, z której powstał, i tak trzeba zaoferować |
| Baza zbiorcza (Collective Database) | baza OFF obok innych, niezależnych danych | przepisy w jednej paczce ze słownikiem | share-alike nie obejmuje niezależnych części |

**Co to znaczy dla projektu:**

- **Kod aplikacji nie podlega ODbL.** Licencja dotyczy bazy, nie programu, który jej używa. Aplikacja zostaje na GPL-3.
- **Paczka danych w aplikacji to publiczne rozprowadzanie bazy pochodnej.** Słownik, tabele i własną bazę definicji trzeba udostępnić na ODbL. W otwartym repozytorium wystarczy, że pliki w `tools/recipes/data/` są publiczne i mają informację o licencji.
- **Przepisy to osobna sprawa.** Treść przepisów pisze model, nie pochodzi z OFF, więc to raczej baza zbiorcza niż pochodna. Odwołania do identyfikatorów słownika mogą to zacierać, dlatego najprościej licencjonować przepisy też na ODbL albo CC BY-SA i nie mieć wątpliwości.
- **Atrybucja w aplikacji:** ekran „Źródła danych” z informacją o Open Food Facts i licencji ODbL, plus wpis w [third-party-notices.md](../../docs/third-party-notices.md).
- **Zawartość i zdjęcia mają osobne licencje.** Same wpisy w bazie OFF są na Database Contents License, a zdjęcia produktów na CC BY-SA. Zdjęć OFF nie dołączaj bez atrybucji (zob. sekcja 8).

Tekst licencji i oficjalne podsumowanie: [opendatacommons.org/licenses/odbl](https://opendatacommons.org/licenses/odbl/). Przy wątpliwościach co do konkretnego zastosowania — sprawdź strony OFF o ponownym wykorzystaniu danych albo skonsultuj z prawnikiem.
- **Gotowe zbiory przepisów** (RecipeNLG, zrzuty z serwisów): licencje niekomercyjne lub niejasne, treść po angielsku, brak powiązania z tagami. Nie używać jako podstawy.
- **Zdjęcia:** patrz sekcja 8. Każde zdjęcie ma zapisane źródło, autora i licencję.

## 13. Kolejność prac

Bieżący stan i następne kroki: [STATUS.md](STATUS.md).

| # | Zadanie | Wynik | Zależy od |
| --- | --- | --- | --- |
| 1 | Pomiar pokrycia (krok 0) | trzy liczby, decyzja o fallbacku — **zrobione 2026-12-09** | — |
| 2 | Słownik składników + walidator (z `formsPl`, `excludeTags`, `excludeWords`) | `vocabulary.json` po przeglądzie — **szkic gotowy 2026-12-10**, przegląd ręczny w toku | 1 |
| 2a | Tabela słów z OFF (wielojęzyczna), formy z taksonomii, reguły składu, zestaw testowy rozpoznawania | `name-index.json`, test z dodatku | 2 |
| 2b | Sprawdzenie hipotezy o składzie (`en:e250`) na mięsie z dodatku | decyzja o regule 15.8 — **zrobione 2026-12-09** ([raport](../tools/recipes/notes/e250-check.md)) | 2a |
| 2c | Własna baza definicji: import, kolejka, crawler dla najpopularniejszych produktów | `products.jsonl` (`derived` + `verified`) | 2a |
| 2d | Klasyfikator n-gramowy — tylko jeśli test pokaże dziurę | wagi w paczce | 2a, 2c |
| 3 | Skan: `categories_tags`, kaskada rozpoznawania, potwierdzenie mięsa, wybór ze słownika dla generycznych | zmiana w aplikacji | 2, 2a, PR 3–4 migracji |
| 4 | Lista dań | `dishes.jsonl` — **zrobione 2026-12-11**, 2035 dań | 2 |
| 5 | Pilot 50 przepisów, poprawki promptu | zatwierdzony prompt — **przepisy gotowe 2026-12-24**, poprawki promptu czekają na decyzje | 4 |
| 6 | Pełne generowanie + walidacja | `recipes.jsonl` | 5 |
| 7 | Test użyteczności na prawdziwych spiżarniach | metryka dopasowań | 3, 6 |
| 8 | Dopasowanie, ranking, ekrany | moduł przepisów w aplikacji | 6 |
| 9 | Zdjęcia: fallback → Commons → generowanie | `images.jsonl`, hosting | 6 |

Punkty 3 i 4–6 mogą iść równolegle. Punkt 9 nie blokuje wydania modułu.

## 14. Otwarte pytania

- Czy `expo-sqlite` wygodnie otwiera gotową bazę z zasobów, czy lepiej trzymać przepisy w JSON-ie — do sprawdzenia po PR 3.
- Czy schemat z enumem kilkuset identyfikatorów przechodzi w structured output — wyjdzie na pilocie.
- Jak traktować produkty złożone (pesto, gotowy sos): jako osobne pozycje słownika czy pomijać. Częściowo rozstrzygnięte: pesto, ketchup, majonez, ajwar i pasta curry są pozycjami słownika; sos pomidorowy z półki nie (zakaz `en:tomato-sauces`).
- ~~Skąd brać `is_lactose_free` dla produktów~~ — rozstrzygnięte w kroku 0: tagi kategorii `en:lactose-free-…`. Dla produktów spoza nabiału warto jeszcze sprawdzić `labels_tags`.
- Licencja zbioru przepisów i hosting zdjęć — decyzja zespołu.
- Ile polskich produktów ma zrzut OFF i jak duża wyjdzie tabela EAN (sekcja 15.4) — do zmierzenia na zrzucie.
- Czy pytanie przy skanie mięsa nie męczy użytkowników — do sprawdzenia na prawdziwym używaniu; alternatywą jest pytanie tylko przy konflikcie dowodów.
- Czy poprawki użytkowników warto zgłaszać do OFF (dopisanie kategorii do produktu) — dobre dla bazy, ale wymaga zgody użytkownika i konta OFF.
- Czy reguła składu z 15.8 daje fałszywe alarmy na surowym mięsie ze składem (drób nastrzykiwany, mielone przyprawione) — w próbce z 2026-12-09 były tylko 3 takie produkty.
- Czy predykcje kategorii z Robotoff są dostępne w formie użytecznej dla potoku.
- Jakie są aktualne zasady OFF dla automatycznych edycji (bot, crawler) — przed zgłaszaniem poprawek z własnej bazy.
- Gdzie publikować bazę pochodną na ODbL (repozytorium wystarczy czy osobne wydanie z opisem) — decyzja zespołu.

## 15. Rozpoznawanie produktu: kategoria i nazwa

Produkt z EAN-em ma dwa źródła informacji o tym, czym jest: tagi kategorii OFF i nazwę. Krok 0 pokazał, że zawodzą w różnych miejscach, więc najwięcej daje ich połączenie.

| Sytuacja | Tagi | Nazwa |
| --- | --- | --- |
| Brak kategorii w OFF (makarony, wiśnie, połowa surowego mięsa) | nic | zwykle wystarcza |
| Tag na ogólnym węźle (`en:cheeses`, `en:frozen-vegetables`) | grupa | doprecyzowuje |
| Przetwór z tagiem gatunku (parówki z kurczaka → `en:chickens`) | myli | słowo „parówki” to wyklucza |
| Nazwa obca lub marketingowa („Flocons d'avoine”, „Salami cheese”, „Tomatpuré”) | wystarcza | myli albo milczy |
| Literówki, skróty („Mięso Mielone Wołoww”, „Filet Kurczaka Kawalki”) | — | wymaga tolerancji błędów |

Wszystko poniżej jest deterministyczne: ten sam produkt i ta sama wersja danych dają zawsze ten sam wynik, a każdą decyzję da się wytłumaczyć („rozpoznano po tagu `en:butters`”). Ciężka praca — odmiana słów, tabele, ewentualnie klasyfikacja modelem — dzieje się w potoku. Aplikacja robi tylko wyszukiwanie w tabelach i porównywanie napisów.

### 15.1 Kaskada

Kolejne warstwy, pierwsza pewna odpowiedź kończy:

1. **Poprawka użytkownika dla tego EAN-u** — zapisana w `product_definitions`, zawsze wygrywa.
2. **Własna baza definicji** ([sekcja 16](#16-własna-baza-definicji-produktów)) — warstwa `verified`, potem `derived`. Na start wystarczy prosta tabela EAN (15.4).
3. **Reguły: tagi + skład + nazwa** — 15.5 i 15.8.
4. **Sama nazwa** — gdy tagów brak (15.2, 15.3), w języku produktu (15.9).
5. **Klasyfikator n-gramowy** (opcjonalny, 15.10) — tylko powyżej progu pewności.
6. **Wybór użytkownika** — lista pozycji słownika z 3 podpowiedziami z warstw 3–5 na górze.

Kolejność wdrażania: najpierw warstwy 1, 3, 4 i 6. Potem własna baza dla najpopularniejszych produktów. Klasyfikator dopiero wtedy, gdy zestaw testowy (15.7) pokaże, ile zostaje dla niego do zrobienia.

Gdy pozycja ma `confirmOnScan`, aplikacja po warstwach 2–5 i tak pyta raz („Rozpoznano: kurczak (surowy). Zgadza się?”), a odpowiedź trafia do warstwy 1.

### 15.2 Dopasowanie słownikowe nazwy

Podstawowa i najtańsza metoda. Działa na polach `formsPl` i `excludeWords` ze słownika.

**Normalizacja nazwy:**

1. małe litery, Unicode NFC;
2. usunięcie liczb z jednostkami i procentów (`500 g`, `1,5%`, `82%`), nazw marek (pole `brands` z OFF, jeśli jest w odpowiedzi) i słów z listy szumu (`premium`, `extra`, `bio`, `keto`, `pgi`, `świeży`…);
3. podział na słowa; myślniki i ukośniki jako separatory.

Polskich znaków nie usuwaj przy dopasowaniu — „masło” i „maslo” odróżnia się łatwiej, gdy w `formsPl` są obie wersje. Wersje bez znaków diakrytycznych generuj w potoku.

**Dopasowanie:**

1. Najpierw frazy wielowyrazowe, potem pojedyncze słowa (najdłuższe dopasowanie wygrywa: „fasola szparagowa” przed „fasola”).
2. Jeśli w nazwie jest którekolwiek `excludeWords` danej pozycji, ta pozycja odpada.
3. **Rzeczownik główny decyduje.** W polskich nazwach produktów pierwszy rzeczownik zwykle mówi, czym produkt jest, a dalsze określają skład: „**Parówki** z piersi kurczaka”, „**Kiełbasa** z indyka”, „**Sos** pomidorowy”. Jeśli pierwsze rozpoznane słowo należy do innej pozycji niż dalsze (albo do listy przetworów bez pozycji w słowniku), wygrywa pierwsze.
4. `formsPl` zawiera tylko rzeczowniki. Przymiotniki („pomidorowy”, „kurczakowy”) celowo nie pasują — „sos pomidorowy” nie jest pomidorem.

**Tolerancja literówek:** dla słów, które nie trafiły dokładnie, podobieństwo trygramów znakowych do `formsPl` (np. próg 0,7). Łapie „Wołoww”, „Kawalki”, „Makron”. To kilkadziesiąt linii kodu, bez zależności.

**Skąd formy:** w potoku, nie w aplikacji. Analizator morfologiczny (np. Morfeusz 2) albo model językowy generuje odmianę każdego `namePl` i synonimu; walidator słownika sprawdza, że żadna forma nie należy do dwóch pozycji. Aplikacja dostaje gotową listę form, więc nie potrzebuje lematyzacji na telefonie.

### 15.3 Tabela słów uczona z OFF

Dopasowanie słownikowe zna tylko słowa, które ktoś wpisał. Resztę można wyliczyć z samego OFF: produkty, które mają dobre tagi, uczą, jakie słowa w nazwie wskazują na którą pozycję słownika. Potem ta wiedza działa dla produktów bez tagów.

1. Ze zrzutu OFF weź produkty sprzedawane w Polsce, z nazwą i tagami z taksonomii.
2. Rozpoznaj każdy samymi tagami (z `offTags` i `excludeTags` słownika); produkty z niejednoznacznym wynikiem pomiń.
3. Dla każdego słowa i pary sąsiednich słów z nazwy policz, przy ilu produktach wystąpiło i jak często wskazywało na tę samą pozycję.
4. Zostaw wpisy o wysokiej precyzji i wsparciu, np. co najmniej 5 produktów i co najmniej 90% wskazań na jedną pozycję.
5. Zapisz `name-index.json`: `słowo → pozycja, precyzja, wsparcie`. Przejrzyj wpisy, których nie ma w `formsPl` — to dobre kandydatury na synonimy.

To w praktyce prosty klasyfikator naiwny Bayesa zamrożony w tabeli. Sam odsiewa marki i słowa marketingowe, bo wskazują na różne pozycje i nie przechodzą progu precyzji. Łapie za to słowa obce i branżowe, których nikt by nie wpisał ręcznie („fusilli”, „flocons”, „passata”, „mozzarella di bufala”).

Kolejność użycia w warstwie 4: najpierw `formsPl` (15.2), potem `name-index.json`, potem trygramy.

### 15.4 Tabela EAN wyliczona w potoku (opcjonalnie)

Najmocniejszy wariant, bo przenosi trudne przypadki do potoku, gdzie można użyć modelu językowego:

1. Dla każdego polskiego produktu ze zrzutu OFF model dostaje nazwę, tagi, listę składników (`ingredients_text`) i słownik, a zwraca `vocabulary_ids` albo „żaden”. To ten sam batch co przy przepisach: structured output z enumem identyfikatorów.
2. Wynik przechodzi przez te same reguły co w aplikacji; rozbieżności z kaskadą (15.5) trafiają do przeglądu.
3. Aplikacja dostaje tabelę `EAN → vocabulary_ids` razem z paczką przepisów.

Na telefonie to nadal czysty lookup — żadnego modelu. Lista składników rozwiązuje to, czego nie widać w nazwie i tagach („mięso z kurczaka 87%, sól, przyprawy, dym wędzarniczy”).

Ograniczenia: rozmiar tabeli zależy od liczby polskich produktów w zrzucie (do zmierzenia), a nowe produkty pojawiają się w OFF szybciej niż aktualizacje paczki — dla nich działa reszta kaskady. Zacznij od warstw 15.2–15.3; tabelę EAN dodaj, jeśli zestaw testowy pokaże, że warto.

### 15.5 Łączenie tagów i nazwy

Najpierw z tagów produktu weź **najbardziej szczegółowe** (te, które nie są przodkami innych jego tagów). Potem:

| Tagi | Nazwa | Wynik |
| --- | --- | --- |
| trafiają w konkretną pozycję, bez `excludeTags` | zgodna albo milczy | pozycja z tagów |
| trafiają w pozycję | zawiera `excludeWords` tej pozycji | odrzuć; jeśli nazwa wskazuje inną pozycję, weź ją, inaczej zapytaj |
| kończą się na węźle niejednoznacznym (lista z walidatora słownika) | wskazuje pozycję **pod tym węzłem** | pozycja z nazwy |
| węzeł niejednoznaczny | milczy | pozycja ogólna, jeśli jest (np. „ser”), inaczej zapytaj |
| brak tagów | wskazuje pozycję | pozycja z nazwy, oznaczona jako mniej pewna |
| wskazują pozycję z jednej grupy | wskazuje pozycję z innej grupy | konflikt: zapytaj, z obiema podpowiedziami |
| brak | brak | wybór ze słownika |

Warunek „pod tym węzłem” jest ważny: nazwa może doprecyzować tag, ale nie może go zastąpić czymś z innej gałęzi. Produkt z `en:frozen-vegetables` i słowem „fasola szparagowa” jest fasolką; produkt z `en:sausages` i słowem „kurczak” nie jest kurczakiem.

W interfejsie rozpoznanie pokazuj jako edytowalną etykietę pod produktem („kurczak · zmień”). Każda poprawka trafia do warstwy 1.

### 15.6 Czy baza wektorowa?

Da się: mały wielojęzyczny model embeddingów zamienia nazwę produktu na wektor, a najbliższy wektor pozycji słownika jest odpowiedzią. Wynik jest powtarzalny przy tej samej wersji modelu. Nie polecam go jako głównego mechanizmu:

- **Myli dokładnie to, co trzeba odróżnić.** „Filet z kurczaka” i „parówki z kurczaka” są w przestrzeni embeddingów blisko siebie, bo różni je jedno słowo. Reguła `excludeWords` rozróżnia je bezbłędnie.
- **Nie tłumaczy się.** Przy błędzie nie wiadomo, co poprawić; w tabeli słów poprawia się jeden wpis.
- **Kosztuje na telefonie:** model to dziesiątki do setek MB i osobne środowisko uruchomieniowe, a nazwy produktów są krótkie i pełne marek, gdzie embeddingi działają gorzej niż na zdaniach.

Gdzie embeddingi mają sens: **w potoku**, do podsuwania kandydatów na synonimy i do grupowania nazw, których nie rozpoznała żadna warstwa. Na urządzenie dopiero wtedy, gdy zestaw testowy pokaże, że warstwy 15.2–15.4 zostawiają istotną dziurę.

### 15.7 Zestaw testowy

Produkty z [dodatku](#17-dodatek-dane-z-kroku-0) z ręcznie wpisaną oczekiwaną pozycją słownika to gotowy zestaw testowy. Trzymaj go w `tests/` razem z odpowiedziami OFF (bez sieci) i licz dla każdej warstwy osobno: ile trafień, ile pomyłek, ile pytań do użytkownika. Pomyłka jest gorsza niż pytanie — próg sukcesu ustaw na liczbie pomyłek, nie na pokryciu. Każdy zgłoszony błąd rozpoznania dopisuj do zestawu.

### 15.8 Skład jako sygnał niezależny od języka

OFF rozbiera `ingredients_text` na kanoniczne `ingredients_tags` (`en:chicken-meat`, `en:salt`) i `additives_tags` (`en:e250`). Identyfikatory są takie same niezależnie od języka etykiety, więc działają dla produktów polskich, włoskich i niemieckich.

Hipoteza sprawdzona 2026-12-09 na 118 polskich produktach mięsnych i rybnych z wyszukiwarki OFF ([raport](../tools/recipes/notes/e250-check.md)):

- **Surowe mięso i ryby** rzeczywiście nie mają składu (22 z 25) albo mają sam mięsny składnik (3 z 3). Brak składu nie oznacza jednak surowego produktu: tak wygląda też 32 z 86 przetworów.
- **Skład widzi peklowanie, nie widzi procesu.** E250 i fosforany znajdują wędliny i parówki. Wędzenia tradycyjnego („łosoś, sól”), konserw („tuńczyk, woda, sól”) i pieczenia w składzie nie widać — te przypadki łapią tagi i nazwa.
- **Skład nie jest lepszy od tagów, ale je uzupełnia.** Tam, gdzie jest, łapie przetwory tak samo jak tagi (76%), a na próbce nie dał żadnego fałszywego alarmu. Dołożony do tagów i nazwy podnosi czułość z 85% do 95%.

**Reguła dla grup mięso i ryby.** Sygnały przetworzenia:

| Siła | Sygnał |
| --- | --- |
| mocny | kategoria: `en:prepared-meats`, `en:meat-preparations`, `en:sausages`, `en:hams`, `en:smoked-fishes`, `en:canned-foods` |
| mocny | nazwa (małe litery, bez polskich znaków) zawiera `wedzon`, `parow`, `kielbas`, `szynk`, `pieczon`, `gotowan`, `w sosie`, `marynowan`, `pasztet`, albo `poledwic`, gdy w nazwie nie ma ryby („dorsz polędwica” to kawałek) |
| mocny | `additives_tags` zawiera azotyn lub azotan: `en:e250`, `en:e251`, `en:e252` |
| mocny | `ingredients_tags` ma więcej niż 2 składniki poza mięsem/rybą i solą (liczone po liściach, patrz niżej) |
| słaby | `additives_tags` zawiera fosforany (`en:e450`, `en:e451`, `en:e452`), a żaden mocny sygnał nie zachodzi |

- Mocny sygnał: przy potwierdzeniu pierwszego skanu (sekcja 3) podpowiedzią jest „przetworzony”, pozycja surowa nie jest proponowana.
- Słaby sygnał: pytanie bez domyślnej odpowiedzi. Fosforany bywają w surowym drobiu nastrzykiwanym solanką, który do przepisu nadal jest surowym mięsem.
- Brak sygnałów przy braku składu i kategorii (ok. ⅓ mięsa i ryb w próbce): też pytanie bez domyślnej odpowiedzi, a nie „surowy”. Wyjątek (2026-12-24): nazwa zawiera `surow` („Łosoś surowy filet”) — wtedy podpowiedzią jest „surowy”. Słowo działa tylko przy braku sygnałów przetworzenia, więc „boczek surowy wędzony” zostaje przetworem.
- Reguła tylko podpowiada odpowiedź przy potwierdzeniu, niczego nie odrzuca po cichu, więc fałszywy alarm kosztuje jedno stuknięcie.

**Liczenie składników.** `ingredients_tags` zawiera każdy składnik razem z przodkami (`en:chicken-breast-fillet`, `en:chicken-fillet`, `en:chicken-meat`, `en:poultry`), a `ingredients_n` liczy też podskładniki — oba zawyżają liczbę. Liczyć trzeba liście: tagi, które nie są przodkiem innego tagu z listy według taksonomii `ingredients.json`. Pomija się liście pod `en:meat`, `en:fish`, `en:crustacean`, `en:mollusc`, `en:poultry`, `en:salt` i klasy funkcyjne dodatków (`en:preservative` itp.). Aplikacja nie potrzebuje całej taksonomii (3,8 MB) — wystarczy mała lista tagów wyliczona w potoku.

**Do sprawdzenia.** W próbce były tylko 3 surowe produkty ze składem, więc fałszywe alarmy reguły składu na surowym mięsie nie są zmierzone. Przed wydaniem: 20–30 skanów surowego mięsa i ryb ze składem (mięso z dodatkiem wody, mielone przyprawione, drób nastrzykiwany). Jeśli fałszywych alarmów będzie dużo, podnieść próg „więcej niż 2”.

Pole `fields` w zapytaniu skanu trzeba rozszerzyć o `ingredients_tags,additives_tags`. Lista składników bywa pusta tak samo jak kategorie, więc to dodatkowy sygnał, nie zastępstwo.

### 15.9 Różne języki w tagach i nazwach

**Tagi z taksonomii nie mają języka.** `en:rolled-oats` to identyfikator, nie angielskie słowo: OFF zamienia na niego „flocons d'avoine”, „płatki owsiane” i „Haferflocken”. Problem dotyczy tylko tagów spoza taksonomii (`pl:Ryż do sushi`, `ko:고추장`):

1. **Ponowna kanonizacja.** Porównaj tekst tagu z nazwami i synonimami w aktualnym `categories.json` w tym samym języku — taksonomia mogła dostać ten synonim po zapisaniu produktu. Robi to potok przy budowie tabel; aplikacja dostaje gotową mapę `tag spoza taksonomii → tag kanoniczny` dla tych, które się udało przypisać.
2. **Tekst tagu jako nazwa.** Jeśli nadal nie pasuje, przepuść jego tekst przez dopasowanie po nazwie (15.2).

**Taksonomia to gotowy słownik wielojęzyczny.** Każdy węzeł ma nazwy i synonimy w wielu językach. W potoku dopisz do pozycji słownika pole `formsOther` — formy z `categories.json` (i z `ingredients.json` przez `offIngredient`) w językach, które realnie pojawiają się w polskich sklepach: angielski, niemiecki, włoski, francuski, hiszpański. Bez ręcznej pracy rozpozna to „Flocons d'avoine”, „Rinder Bulion”, „Concentrado de tomate”.

**Nazwę dopasowuj w jej języku.** Produkt ma pole `lang` i osobne pola `product_name_pl`, `product_name_en` itd. Kolejność: `product_name_pl`, potem `product_name` w języku `lang`, potem pozostałe. Formy z innego języka dopuszczaj:

- zawsze dla fraz wielowyrazowych;
- dla pojedynczych słów tylko w języku produktu albo gdy słowo nie koliduje z formą innej pozycji w żadnym języku. Krótkie słowa kolidują: włoskie „pasta” to makaron, polskie to pasta do kanapek; „chips” to inne rzeczy po angielsku i po brytyjsku.

Walidator słownika wypisuje kolizje form między językami; rozstrzyga człowiek.

**Tabela słów (15.3) jest wielojęzyczna z natury**, bo uczy się na produktach sprzedawanych w Polsce, a wśród nich są importowane z nazwami włoskimi czy niemieckimi.

### 15.10 Własny model ML — kiedy ma sens

Ma sens jedna forma: **liniowy klasyfikator na n-gramach znakowych** (w stylu fastText albo regresja logistyczna). Wejście: nazwa, tagi, `ingredients_tags`. Wyjście: pozycja słownika z prawdopodobieństwem.

- **Dlaczego taki:** n-gramy znakowe same radzą sobie z odmianą, literówkami i wieloma językami („kurczak/kurczaka”, „Wołoww”, „pollo”). Model to tabela wag rzędu kilku MB. Wnioskowanie to suma wag i wybór maksimum, kilkadziesiąt linii TypeScriptu, bez środowiska ML na telefonie. Wynik deterministyczny.
- **Skąd etykiety:** z OFF, z produktów, które reguły (15.5, 15.8) rozpoznają pewnie, oraz z warstwy `verified` własnej bazy (sekcja 16). To uogólnienie tabeli słów z 15.3: tabela pamięta pojedyncze słowa, model łączy wiele słabych sygnałów naraz.
- **Główne ryzyko:** model uczy się błędów OFF. Prosciutto oznaczone jako `en:pork` nauczyłoby go, że szynka to wieprzowina. Etykiety generuj już z regułami wykluczeń, a oceniaj na ręcznie oznaczonym zestawie testowym, nigdy na danych OFF.
- **Próg:** poniżej np. 0,9 prawdopodobieństwa model nie decyduje, tylko podsuwa podpowiedzi przy pytaniu.
- **Trening w potoku** (`02d-classifier.ts` albo skrypt w Pythonie), wagi w paczce razem z przepisami, wersjonowane.

Bez sensu na tym etapie: dostrajanie transformera albo małego LLM-a na telefon i rozpoznawanie zdjęć na urządzeniu — duży koszt, mały zysk względem warstw powyżej.

**Robotoff.** OFF ma własny system ML, który m.in. proponuje kategorie produktów. Sprawdź, czy jego predykcje są dostępne przez API albo w zrzucie — mogą być dodatkowym sygnałem w potoku za darmo. Nie weryfikowałem, w jakiej formie są dziś udostępniane.

## 16. Własna baza definicji produktów

Baza, która korzysta z OFF, ale trzyma tylko sprawdzone, poprawione definicje produktów: kategorie, `vocabulary_ids`, flagi diety, informację surowe/przetworzone, znormalizowaną nazwę. Powstaje w potoku, aplikacja dostaje ją w paczce jako warstwę 2 kaskady (15.1). Rozszerza tabelę EAN z 15.4: zamiast samych identyfikatorów słownika trzyma pełną definicję ze źródłem każdego pola.

Sens: cała niepewność zostaje w potoku, gdzie są duże modele, czas i człowiek do przeglądu. Telefon dostaje pewne dane i dalej działa offline.

### 16.1 Warstwy danych zamiast nadpisywania

Dla każdego produktu i każdego pola trzy warstwy:

| Warstwa | Zawartość | Kto pisze |
| --- | --- | --- |
| `off_raw` | kopia z OFF z datą pobrania | skrypt importu |
| `derived` | wynik reguł, modeli i agenta, z polami `source`, `confidence`, `model`, `promptVersion` | crawler |
| `verified` | wartość zatwierdzona przez człowieka | przegląd |

Aplikacja bierze najwyższą dostępną warstwę. Gdy OFF zmieni produkt, wiadomo, które pola `derived` przeliczyć, a ręczne poprawki z `verified` nie giną. Jeśli nowa wersja OFF zaprzecza `verified`, produkt wraca do kolejki przeglądu.

Format jak reszta potoku: JSONL z kluczem EAN w `tools/recipes/data/products.jsonl`, commitowany, z diffem w PR.

### 16.2 Crawler jako kolejka priorytetów

Nie przebieg po całej bazie, tylko kolejka. Kolejność obsługi:

1. produkty popularne (OFF ma liczniki skanów) i produkty z próbek zespołu;
2. produkty bez kategorii albo z węzłem niejednoznacznym (lista z walidatora słownika);
3. produkty z konfliktem między tagami, nazwą i składem (reguły z 15.5 i 15.8 dają różne odpowiedzi);
4. produkty, których `off_raw` zmieniło się od ostatniego przebiegu.

**Wejście agenta:** nazwy we wszystkich językach, `generic_name`, tagi, skład, `ingredients_tags`, `additives_tags`, marka, gramatura, etykiety (`labels_tags`) i zdjęcie frontu. Zdjęcie przydaje się głównie tam, gdzie nazwa jest pusta albo marketingowa — model wizyjny odczytuje z opakowania, czym produkt jest.

**Wyjście:** structured output ze schematem definicji (`vocabulary_ids` jako enum słownika, `processed: boolean`, flagi diety, kanoniczne tagi OFF, uzasadnienie w jednym zdaniu). To ten sam mechanizm batcha co przy przepisach (sekcja 6) albo wariant bez API z sekcji 11.

**Zdjęcia:** pobieraj ze zrzutów OFF albo z rozsądnym limitem i `User-Agent` z kontaktem, nie masowo z API. Zdjęcia produktów w OFF są na CC BY-SA; analiza modelem jest w porządku, ale samych zdjęć nie dołączaj do aplikacji bez atrybucji.

### 16.3 Bramki jakości

Najważniejsza część: bez nich baza zamienia się w zbiór wiarygodnie wyglądających błędów.

- **Zgodność z regułami.** Jeśli wynik agenta zaprzecza regułom deterministycznym (np. agent mówi „surowy kurczak”, a skład ma `en:e250`), rekord idzie do przeglądu zamiast do `derived`.
- **Dwa modele dla przypadków granicznych.** Dla mięsa, ryb i produktów z konfliktem drugi model innego dostawcy rozpoznaje produkt niezależnie; zapis tylko przy zgodzie (jak recenzent z kroku 4).
- **Zestaw testowy.** Ten sam co w 15.7, rozszerzony o produkty z warstwy `verified`. Każda zmiana promptu albo modelu crawlera przechodzi przez niego przed pełnym przebiegiem.
- **Próbka do przeglądu.** Losowe rekordy z każdego przebiegu plus wszystkie z niską pewnością.

### 16.4 Licencja i oddawanie poprawek do OFF

Baza zbudowana z danych OFF jest bazą pochodną na licencji ODbL (szczegóły w [sekcji 12](#12-licencje)). Dołączając ją do aplikacji, rozprowadzacie ją publicznie, więc trzeba ją udostępnić na tych samych warunkach — np. jako plik w repozytorium albo w wydaniu na GitHubie.

To prowadzi do najlepszej wersji pomysłu: **zgłaszać poprawki z powrotem do OFF**. Poprawiacie wtedy źródło dla wszystkich, a własna baza z czasem się kurczy, zamiast rozjeżdżać się z OFF. OFF ma zasady dla botów i automatycznych edycji (osobne konto, uzgodnienie z zespołem projektu). Na początek bezpieczniej zgłaszać ręcznie i tylko poprawki z warstwy `verified`.

### 16.5 Prywatność

Crawler działa wyłącznie na publicznych danych OFF, więc NFR-02 zostaje nienaruszone. Kolejkę priorytetów ustalaj z liczników popularności OFF i próbek zespołu, nie z EAN-ów skanowanych przez użytkowników aplikacji — wysyłanie ich na serwer byłoby wyjątkiem od NFR-02. Ewentualne zgłaszanie nierozpoznanych produktów przez użytkowników tylko jako jawna, dobrowolna akcja („Zgłoś ten produkt”).

## 17. Dodatek: dane z kroku 0

### 17.1 Produkty zeskanowane w kuchni (2026-12-09)

Kolumna „Tagi” pokazuje tylko najbardziej szczegółowe tagi z taksonomii. „Ocena” to ręczna ocena przy słowniku, którego jeszcze nie ma.

| EAN | Nazwa | Tagi | Ocena |
| --- | --- | --- | --- |
| 5904378647599 | Dried tomatoes | `en:dried-tomatoes` | tagi |
| 5905118044975 | Ryż Do Sushi | — (tylko `pl:Ryż do sushi`) | nazwa |
| 8008912421038 | Pasta Di Gragnato Pgi Fusilli Corti Bucati | — | nazwa |
| 5905118085961 | Makaron chow mein | — | nazwa |
| 5905279893269 | makaron Penne | `en:pastas` | tagi |
| 5900617016492 | Nasiona Chia | `en:chia` | tagi |
| 5905279893153 | Makaron Spaghetti | `en:spaghetti` | tagi |
| 5900049816608 | 5-jajeczna Krajanka | `en:egg-noodles` | tagi |
| 4056489789284 | Flocons d'avoine complète | `en:rolled-oats` | tagi |
| 5907069000017 | Cukier Biały | `en:granulated-sugars` | tagi (`staple`) |
| 5904142000018 | Mąka pszenna tortowa | `en:wheat-flours` | tagi (`staple`) |
| 5900617002945 | Otręby owsiane | `en:bran` | zależy od słownika |
| 8008912770464 | Pasta di Gragnano P.G.I. Rigatoni | `en:dry-pastas` | tagi |
| 5901044020434 | Sos tysiąca wysp | `en:thousand-island-dressings` | poza słownikiem (produkt złożony) |
| 5901044027549 | Ketchup premium sycylijski KETO do pizzy | `en:tomato-ketchup` | tagi; ma też `en:tomato-sauces` |
| 5900783009960 | Pudliszki Tomatpuré | `en:tomato-purees`, śmieć `en:Dagligvarer` | **błędny tag**: to koncentrat (`product_name_pl` „Koncentrat Pomidorowy”, duńskie „tomatpuré”); nazwa to poprawia |
| 5900120010277 | Mleko 1,5% bez laktozy | `en:lactose-free-milk`, `en:uht-milks` | tagi |
| 5000112678208 | Coca Cola Zero | `en:diet-cola-soft-drink` | nie-składnik |
| 5905118086296 | Sriracha | `en:hot-sauces` | tagi (węzeł niejednoznaczny) |
| 5902495002260 | Jogurt Śmietankowy bez laktozy | `en:lactose-free-yogurts` | tagi |
| 7613036216241 | Majonez lekki | `en:light-mayonnaises` | tagi |
| 5900512985923 | Masło extra 82% tłuszczu | `en:butters` | tagi |
| 5900084229395 | Musztarda Sarepska | `en:mustards` | tagi |
| 5900512700090 | Ser sałatkowo-kanapkowy półtłusty | `en:cheeses` | tagi, tylko „ser” |
| 5907544130789 | Pomodori Secchi Sottolio | `en:dried-tomatoes-in-oil` | tagi |
| 7613036507028 | Rinder Bulion | `en:beef-broth` | tagi |
| 80042532 | Concentrado de tomate | `en:tomato-pastes`, śmieć `en:Groceries` | tagi |
| 20980610 | Salami cheese | `en:cheeses` | tagi, tylko „ser” |
| 5902802760647 | Jaja moja kurka | `en:chicken-eggs` | tagi |
| 8007660012871 | Prosciutto Cotto | `en:pork` | **fałszywe trafienie** (wędlina jako wieprzowina); nazwa to wyklucza |
| 5900531000508 | Twój Smak Serek śmietankowy | `en:cream-cheeses` | tagi |
| 8801005171472 | Gochujang | `en:hot-sauces`, `ko:고추장` | tagi (węzeł niejednoznaczny) |
| 5903154542653 | Warzywa na patelnię po grecku | `en:frozen-vegetables` | poza słownikiem (mieszanka) |
| 8710449944286 | Super long fries | `en:frozen-potato-fries` | tagi (o ile frytki są w słowniku) |
| 5903154549751 | Wiśnie Bez Pestek | — | nazwa |
| 5903154549829 | Fasola szparagowa cięta Mroźna Kraina | `en:frozen-vegetables`, `pl:Mrozonki warzywa` | nazwa (tag płytki) |

Podsumowanie: 26 trafień tagami, 5 dodatkowych nazwą, 4 poza słownikiem lub błędne, 1 nie-składnik.

### 17.2 Mięso i ryby wyszukane w OFF (2026-12-09)

Wyszukiwarka OFF po nazwie, produkty z Polski, do 8 wyników na zapytanie. Tagi bez ogólnych węzłów (`en:meats`, `en:poultries` itp.).

| Zapytanie | Wyników | Obserwacje |
| --- | --- | --- |
| filet z kurczaka | 8 | 4 bez tagów; reszta `en:chickens`, bez `en:chicken-breasts`; jeden plaster wędliny z `en:prepared-meats`; jedno danie gotowe z `en:meals` |
| mięso mielone | 8 | 4 bez tagów; wieprzowo-wołowe ma `en:pork` + `en:beef`; z kurczaka `en:chickens`; z indyka błędnie `en:minced-turkey-ham` |
| schab | 7 | wędzone zwykle `en:hams` + `en:prepared-meats`; „Schab wędzony na wiśniowo” tylko `en:pork-loin`; część bez tagów |
| łosoś | 7 | wędzone `en:smoked-salmons`; marynowany tylko `en:salmons`; z puszki `en:canned-salmons`; surowego brak w wynikach |
| dorsz filet | 2 | oba bez tagów |
| karkówka | 2 | obie bez tagów |
| kiełbasa | 7 | `en:prepared-meats`, `en:sausages`; parówki z kurczaka mają też `en:chickens`; jedna bez tagów |

Wniosek: tagi odczytują gatunek, a przetworzenie zwykle, ale nie zawsze. Kawałka mięsa nie odczytują wcale.
