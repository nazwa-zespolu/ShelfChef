# Pokrycie słownika na produktach z kroku 0

Stan na 2026-12-10, słownik 327 pozycji (`data/vocabulary.json`). Pełne tabele produkt po produkcie generuje `npm run vocab:coverage` do [vocabulary-coverage.generated.md](vocabulary-coverage.generated.md). Ta notatka je podsumowuje i tłumaczy.

## Jak liczone

- **Bez sieci.** Tagi produktu to wyłącznie tagi z tabeli 17.1 poradnika (tam podane są tylko najbardziej szczegółowe). Skrypt dokłada przodków z `categories.json`, bo tak przychodzi `categories_tags` z API, Tagi spoza taksonomii (`en:Dagligvarer`, `pl:Mrozonki warzywa`, `ko:고추장`) nie mają przodków; liczą się tylko wtedy, gdy pozycja ma je w `freeTags` (gochujang: `ko:고추장`).
- **Kaskada** to uproszczona wersja sekcji 15.2 i 15.5 w `src/vocab-match.ts`: najbardziej szczegółowa pozycja z tagów, `excludeTags`, węzły niejednoznaczne z `data/ambiguous-nodes.json`, dopasowanie nazwy po `formsPl` (najdłuższa fraza, `excludeWords` jako weto, pierwszy rozpoznany rzeczownik wygrywa). Bez trygramów, `formsOther` i tabeli słów z 15.3.
- **Oczekiwaną pozycję** dla każdego produktu wpisałem ręcznie w `src/fixtures/kitchen-17-1.json`. Tam, gdzie dopuszczalne są dwie odpowiedzi, zapisałem obie (np. Sriracha: `sriracha` albo ogólny `sos ostry`).

## Wynik na 36 skanach (17.1)

34 produkty to składniki. Coca-Cola i sos tysiąca wysp nie powinny trafić w słownik.

| Wskaźnik | Same tagi | Tagi + nazwa | Szacunek ręczny z sekcji 3 |
| --- | --- | --- | --- |
| Trafia w poprawną pozycję | **27/34 (79%)** | **34/34 (100%)** | 26/35 (74%) i 31/35 (89%) |
| — w tym tylko pozycja ogólna, choć jest szczegółowa | 2 | 0 | |
| Brak rozpoznania | 6 | 0 | |
| Pomyłka | 1 | 0 | |
| Nie-składnik poprawnie odrzucony | 2/2 | 2/2 | |

**Wynik „tagi + nazwa” jest zawyżony.** Słownik budowałem, znając tę próbkę, i część form dopisałem pod nią: `fusilli corti bucati`, `makaron chow mein`, `tomatpuré`, `rinder bulion`, `warzywa na patelnię po grecku`, `wiśnie bez pestek`, `flocons d'avoine`, `concentrado de tomate`, `pomodori secchi`. To zestaw treningowy, nie testowy. Uczciwą miarą będzie zestaw z kroku D (sekcja 15.7) na produktach, których słownik nie „widział”. Wynik samymi tagami nie zależy od form i jest wiarygodniejszy, choć przy 34 produktach błąd szacunku to wciąż kilkanaście punktów procentowych.

### Co trafia samymi tagami (27)

Produkty suche, sosy, nabiał, przetwory pomidorowe i jajka. Przetwory pomidorowe trafiają w osobne pozycje (`en:tomato-pastes`, `en:tomato-purees`, `en:dried-tomatoes`, `en:ketchup`), żadna nie używa `en:tomato-sauces` ani `en:tomatoes-and-their-products`. Ketchup ma też `en:tomato-sauces`, ale to nie przeszkadza.

Dwa z tych trafień kończą się na pozycji ogólnej, mimo że w słowniku jest szczegółowa:

| Produkt | Tagi dają | Powinno być | Co pomaga |
| --- | --- | --- | --- |
| makaron Penne | makaron (`en:pastas`) | penne | nazwa |
| Sriracha | sos ostry (`en:hot-sauces`) | sriracha | nazwa |

Gochujang trafia teraz samymi tagami przez wolny tag `ko:고추장`. Bez niego (tylko `en:hot-sauces`) nazwa zawęża „sos ostry” do gochujangu, bo pozycja ma `withinTags: en:hot-sauces`. Produkt z OFF błędnie otagowany `en:curry-pastes` też trafia w gochujang, bo słowo „gochujang” wyklucza pastę curry.

### Dlaczego nie trafia samymi tagami (7)

| Produkt | Przyczyna |
| --- | --- |
| Ryż Do Sushi | jedyny tag to `pl:Ryż do sushi`, spoza taksonomii |
| Pasta Di Gragnano … Fusilli | brak tagów |
| Makaron chow mein | brak tagów |
| Wiśnie Bez Pestek | brak tagów |
| Fasola szparagowa cięta | tylko `en:frozen-vegetables`; ten węzeł nie leży nad żadną pozycją słownika |
| Warzywa na patelnię po grecku | tylko `en:frozen-vegetables` |
| **Prosciutto Cotto** | **pomyłka**: tylko `en:pork`, więc tagi dają „wieprzowinę”. Nazwa to naprawia: „prosciutto” i „cotto” są w `excludeWords` wieprzowiny, a „prosciutto” to forma szynki |

Wszystkie siedem rozpoznaje nazwa. Dla mrożonek z samym `en:frozen-vegetables` kaskada sprawdza, czy pozycja z nazwy leży „pod” tagiem. Bezpośrednio nie leży, bo `en:green-beans` nie jest potomkiem `en:frozen-vegetables`. Mają jednak wspólnego potomka (`en:frozen-green-beans`), więc przyjąłem to jako zgodność.

## Mięso i ryby: próby z opisów 17.2

Tabela 17.2 to wyniki wyszukiwania, nie skany, i nie podaje EAN-ów. Z jej obserwacji odtworzyłem 21 przypadków (`src/fixtures/meat-fish-17-2.json`): nazwy i tagi takie, jak opisano. Tę próbę układałem po zbudowaniu słownika, ale same przypadki wybierałem znając jego reguły, więc to sprawdzian reguł, nie pomiar.

| Wynik | Same tagi | Tagi + nazwa |
| --- | --- | --- |
| Poprawna pozycja | 6 | 16 |
| Przetwór poprawnie odrzucony | 3 | 4 |
| Pytanie | 1 | 0 |
| Brak | 6 | 1 |
| **Pomyłka** | **5** | **0** |

Wnioski:

- **Same tagi mylą się w mięsie** (5/21): parówki z kurczaka zostają kiełbasą, schab wędzony z samym `en:pork-loin` i Prosciutto Cotto zostają wieprzowiną, mielone z kurczaka zostaje kurczakiem, łosoś marynowany zostaje łososiem. To potwierdza wnioski 2–3 z sekcji 3. Rozpoznania mięsa nie wolno opierać na samych tagach, a `confirmOnScan` jest potrzebne.
- **Weto z nazwy działa w obie strony:** odrzuca pozycję z tagów („wędzony”, „marynowany”, „prosciutto”) i przekierowuje na pozycję z nazwy, o ile ta nie jest wykluczona tagami produktu. Tę drugą regułę dodałem po błędzie: „Polędwica z kurczaka w plastrach” z `en:prepared-meats` trafiała w kurczaka.
- **„Mięso mielone z indyka” z błędnym `en:minced-turkey-ham` kończy się pytaniem.** Nazwa wskazuje mięso mielone, ale ten tag nie ma wspólnego potomka z jego `offTags`. Pytanie jest tu lepsze niż zgadywanie. Dopisanie `en:minced-turkey-ham` do mięsa mielonego zamieniłoby je na pomyłkę dla prawdziwej wędliny z indyka.

## Czego ten pomiar nie sprawdza

- Literówek („Mięso Mielone Wołoww” trafia, ale tylko dlatego, że „mięso mielone” stoi przed literówką), nazw obcojęzycznych spoza `formsPl` i składu (15.8).
- Produktów bez nazwy polskiej i bez tagów: pomiar nie zna `lang` ani `product_name_*`.
- Konfliktów tagi–nazwa z różnych grup. W 17.1 był jeden („Salami cheese”: tagi dają ser, nazwa salami), a kaskada słusznie została przy serze.
