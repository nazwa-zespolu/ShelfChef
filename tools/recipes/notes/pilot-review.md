# Pilot 50 przepisów — uwagi do promptu

> **Aktualizacja 2026-12-25.** P1–P6 i S1–S4 są wprowadzone (`prompts/recipe.md`, `data/changes/2026-12-25-after-pilot.json`), a przepisy leżą w `data/recipes.jsonl`. Decyzje: dieta liczona z wymaganych, z uwagą przy opcjonalnych; płynne żółtko z ostrzeżeniem tam, gdzie jest typowe; namaczanie w polu `advanceHours`; do limitu 12 nie wlicza się sól, pieprz, woda, olej i oliwa. Parmezan zostaje niewegetariański, bez wariantu.
>
> **Próba nowego promptu (14 przepisów i jedna odmowa):** przed poprawkami 4 z 14 nie przeszły walidacji (słowa w innym znaczeniu: „nitki” małży, „woda” do płukania, „kopytka” jako gnocchi, „wywar” jako bulion), a 6 z 14 przekroczyło limit 8 składników spoza podstawowych. Limit wymusił usunięcie m.in. grzybów i natki z krupniku. Próba jest mała, a dania były celowo trudniejsze, więc wyniku nie da się wprost porównać z pilotem.

Stan na 2026-12-24. Przepisy: `data/recipes.pilot.jsonl`, wyniki i lista poprawek: `notes/pilot-validation.md`. Zmian z tego pliku **nie wprowadziłem** ani w `prompts/recipe.md`, ani w słowniku. Czekają na przegląd człowieka.

## Wniosek

Prompt daje przepisy o poprawnej strukturze: 41 z 50 przeszło walidację od razu, a żaden błąd nie był brakującym składnikiem. Większe ryzyko leży tam, gdzie walidator nie sięga: w zamiennikach, składnikach opcjonalnych i czasie. Przed pełnym przebiegiem proponuję wprowadzić zmiany P1–P4 oraz S1–S3.

## Ile ten wynik jest wart

- Prompt, przepisy i walidator napisał ten sam model, który znał reguły z sekcji 7. Inny generator wypadnie prawdopodobnie gorzej.
- Przepisy pisałem w zwartym zapisie, a skrypt zamieniał je na JSON i wstawiał tytuł z listy dań. Pilot **nie mierzy** więc błędów składni JSON ani przepisywania `dishId` i `title`.
- Przepisy powstawały po 10 w jednej rozmowie, nie jako osobne zapytania.
- Nikt niczego nie ugotował. Proporcje i czasy to moja ocena, bez drugiego recenzenta.
- Wybór dań: 50 różnych kotwic, 31 klasyków (62%, a w całej liście 35%). Klasyki są łatwiejsze. Pominąłem dania, których głównego składnika brakuje w słowniku (niżej).

## Typowe błędy

1. **Skracanie nazw.** Po pierwszym użyciu model pisze „kapusta” zamiast „kapusta czerwona”. Czytelnik to rozumie, walidator nie.
2. **Słowa składnikowe w innym znaczeniu.** „Odparuje woda”, „wielkości orzecha włoskiego”.
3. **Zamienniki dobrane po podobieństwie, nie po technice.** 7 usuniętych w 6 przepisach. To najczęstszy prawdziwy błąd pilota i żadna reguła go nie wykrywa.
4. **Krok zależny od składnika opcjonalnego.** Jeden wyraźny przypadek (halloumi). Łagodniejszy: w pęczotcie pierwszy krok w całości dotyczy opcjonalnych grzybów suszonych.
5. **Czas przy pracy partiami.** Pierogi, placki i dwie blachy łatwo zaniżyć.
6. **Limit składników obcina smak.** 15 z 50 przepisów doszło do 8 składników spoza podstawowych, a 6 do 12 łącznie. Barszcz ukraiński stracił śmietanę i czosnek, lasagne oregano, łosoś teriyaki dymkę i ocet ryżowy.

## Proponowane zmiany w `prompts/recipe.md`

| nr | miejsce | propozycja | powód |
| --- | --- | --- | --- |
| P1 | Kroki, pkt 4 | „Używaj pełnej nazwy ze słownika za każdym razem: »kapusta czerwona«, nie »kapusta«”. | błąd 1 |
| P2 | Kroki, nowy pkt | „Nie używaj nazw składników w porównaniach ani opisach (»wielkości orzecha«, »odparuje woda«). Rozmiar podaj w centymetrach”. | błąd 2 |
| P3 | `substitutes` | „Zamiennik musi mieć ten sam czas i sposób obróbki. Kaszy, ryżu, makaronu ani gatunku mięsa nie zamieniaj, jeśli czas gotowania się różni. W razie wątpliwości zostaw pustą listę”. | błąd 3 |
| P4 | `required` | „Kroki muszą dać się wykonać bez składników opcjonalnych. Dodawaj je na końcu kroku albo w ostatnim kroku”. | błąd 4 |
| P5 | `timeMin` | „Dolicz krojenie i pracę partiami (druga blacha, kolejne patelnie)”. | błąd 5 |
| P6 | Składniki, pkt 1 | Pozwolić na odmowę: `{"dishId": "…", "skip": "brak wina"}`, gdy brakuje składnika z tytułu. Wymaga zmiany schematu i walidatora. | dania poza słownikiem |

## Poza promptem

**Słownik** (przez `data/changes/`):

- S1: „bułka tarta” nie ma formy „bułce tartej”. Warto sprawdzić miejscownik także w innych nazwach dwuwyrazowych.
- S2: „piórka” i „pióra” (penne) oraz „pudding” (budyń) kolidują ze zwykłym językiem kuchennym. „Cebula w piórkach” będzie w setkach przepisów.
- S3: `broaderThan` kaszy obejmuje gryczaną, jaglaną i bulgur, a pomija jęczmienną. Do decyzji, czy celowo.
- S4: brakuje wina i piwa, a co najmniej 9 dań ma je w tytule (np. „Mule w białym winie”, „Golonka pieczona w piwie”). Trzeba dodać pozycje albo usunąć dania.

**Walidator:**

- W1: sama reguła nazw oznaczyła 6 z 50 przepisów, w których nie było nic do poprawienia dla czytelnika. Bez S1–S2 i P2 przy pełnym zbiorze byłoby to ok. 12% przepisów (szacunek z małej próby).
- W2: składniki spoza słownika (np. „wino”) są dla niego niewidoczne, bo szuka tylko nazw ze słownika. To zadanie dla recenzenta.
- W3: `timeMin` przyjmuje 5–360 minut. To moja wartość, poradnik mówi tylko o „rozsądnym zakresie”.

## Do decyzji człowieka

1. **Dieta a składniki opcjonalne.** Flagi liczą się tylko z wymaganych, zgodnie z sekcją 7. Pęczotto wychodzi więc wegetariańskie „sprawdź”, choć na liście ma opcjonalny parmezan, który w słowniku jest niewegetariański. W raporcie takie wyniki mają gwiazdkę. Aplikacja powinna to pokazać albo liczyć flagę ze wszystkich składników.
2. **Parmezan i bulion.** Przez parmezan risotto z grzybami dostaje „nie” dla diety wegetariańskiej. Czy dodawać „ser” jako zamiennik i pokazywać wariant?
3. **Jajka.** Prompt każe ścinać żółtka, więc szakszuka i jajka po turecku mają żółtka na twardo. To bezpieczne, ale nietypowe dla tych dań. Alternatywa: płynne żółtko z ostrzeżeniem.
4. **Namaczanie przez noc.** `timeMin` go nie liczy (fasolka, groch, śledź), wspomina o nim tylko pierwszy krok. Może potrzebne jest osobne pole.
5. **Limit 12 składników.** Czy podstawowe (sól, woda, olej) mają się do niego wliczać?

## Na co patrzeć przy przeglądzie

Najbardziej ryzykowne przepisy: `mus-czekoladowy` i `spaghetti-carbonara` (jajka w kąpieli wodnej), `udka-kacze-duszone-z-czerwona-kapusta` i `cebularze-lubelskie` (czas), `blondie-z-ciecierzycy` (proporcje), `sledz-w-oleju-z-cebula` (moczenie i przechowywanie).
