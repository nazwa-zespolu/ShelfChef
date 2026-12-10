# Słownik składników: do ręcznej decyzji

Stan na 2026-12-10: 327 pozycji, walidator przechodzi bez błędów (`npm run validate:vocab`). Każda pozycja poniżej to decyzja, którą podjąłem sam, a która zmienia przepisy albo rozpoznawanie. Warto, żeby ktoś ją potwierdził albo odwrócił. Identyfikatory pozycji podaję w nawiasach.

## Rozstrzygnięte (2026-12-10)

- **Granulacja mięsa zostaje.** Mielone, wątróbka, żołądki, boczek i tuńczyk z puszki to osobne pozycje, a gatunki wykluczają ich tagi. Mielone z kurczaka nie spełni przepisu na filet z kurczaka, i tak ma być.
- **Pozycje bez węzła w taksonomii zostają.** Rozpoznają je nowe pola (rozszerzenie schematu z sekcji 4):
  - `freeTags`: tagi spoza taksonomii, które OFF zapisuje produktom (`ko:고추장`, `en:Gochujang`, `hr:Gochujang`, `en:Korean chili paste`). Porównuje się je po normalizacji: bez prefiksu języka, akcentów i wielkości liter.
  - `withinTags`: węzeł taksonomii, pod którym pozycja leży (gochujang ⊂ `en:hot-sauces`, `en:condiment-pastes`; korzeń pietruszki ⊂ `en:root-vegetables`). Dzięki temu nazwa może zawęzić ogólny „sos ostry” do gochujangu.
  - Takie pozycje są dwie: `pl:gochujang` i `pl:korzen-pietruszki`. Mak ma jednak węzeł (`en:papaver-seeds`, angielska nazwa „Papaver seeds”) i dostał zwykłe `offTags`.
  - Tagi gochujangu sprawdziłem w OFF (100 produktów z wyszukiwania „gochujang”). Tagi korzenia pietruszki są zgadnięte, bo wyszukiwarka OFF ich nie zwróciła, i trzeba je sprawdzić na prawdziwych skanach.
- **Dieta ma trzeci stan `"maybe"`, gdy odpowiedź zależy od konkretnego produktu.** Szczegóły w sekcji „Flagi diety”.

## Granulacja

- **Wątróbka łączy wszystkie gatunki (drobiowa, wieprzowa, wołowa, cielęca…) (`en:chicken-liver`).** Wątróbka drobiowa i wieprzowa to w polskiej kuchni różne dania, więc być może trzeba je rozdzielić.
- **Żeberka, golonka, karkówka, schab i łopatka to tylko formy wieprzowiny (`en:pork`).** Zgodnie z regułą „kawałek nie jest pozycją”, ale żeberka i golonka zmieniają danie tak samo jak mięso mielone.
- **Boczek obejmuje surowy boczek, bekon, pancettę, słoninę i skwarki (`en:bacon` + `en:pork-belly`, `en:back-bacon`, `en:pancetta`, `en:lardons`); wieprzowina wyklucza te tagi.** Surowy boczek do pieczenia i wędzony do żurku to w przepisie różne rzeczy.
- **Tuńczyk oznacza wyłącznie tuńczyka z puszki (`en:canned-tunas`, grupa „wędliny i przetwory”).** Świeży stek z tuńczyka trafi w niego tylko po nazwie, bez tagu.
- **Śledź jest przetworem bez `confirmOnScan` (`en:herring`), a ogólna „ryba” wyklucza śledzie i anchois.** W sklepie śledź prawie zawsze jest marynowany lub solony, ale surowe płaty też się zdarzają.
- **„Ser” to pozycja ogólna (`en:cheeses`), a gouda, edam, cheddar i ementaler są tylko jej formami.** Szczegółowe pozycje dostały mozzarella, feta, parmezan, ser kozi, camembert/brie, ser pleśniowy i halloumi. Z sera wykluczyłem serki kremowe, mascarpone i ricottę. Do sprawdzenia, czy cheddar (burgery) nie zasługuje na własną pozycję.
- **Jogurt naturalny obejmuje też `en:lactose-free-yogurts` (`en:plain-yogurts`).** Inaczej „Jogurt śmietankowy bez laktozy” z 17.1 nie trafiałby tagiem. Ten węzeł może jednak zawierać jogurty smakowe; zaporą są `excludeWords` („truskawkowy”, „waniliowy”…).
- **Ogórek kiszony, konserwowy i małosolny to jedna pozycja (`en:pickled-cucumbers`).** Do zupy ogórkowej potrzebny jest kiszony, a konserwowy smakuje inaczej.
- **Gołe „groszek” należy do groszku zielonego, a nie konserwowego (`en:green-peas`).** W sklepie „Groszek” bez przymiotnika to często puszka; tagi zwykle to rozstrzygają, ale nazwa wskaże zielony.
- **Gołe „fasola” należy do pozycji ogólnej (`en:common-beans`), która jest szersza niż fasola biała, czerwona i czarna.** Przepis na „fasolę” spełni każda z nich.
- **Ryż do sushi obejmuje `en:glutinous-rices` (`en:sushi-rice`).** Ryż kleisty (do deserów azjatyckich) to nie to samo co japoński ryż do sushi, ale w sklepie bywa mylony.
- **Makaron chiński łączy pszenne noodle, udon i ramen (`en:wheat-noodles`).** Automatyczne `offIngredient` wskazało przez to `en:udon`.
- **Czereśnia obejmuje `en:frozen-cherries` (`en:cherries`).** Mrożone „cherries” w Polsce to częściej wiśnie; wiśnia ma osobną pozycję tylko z `en:morello-cherries`.
- **Dżem łączy dżemy, konfitury, powidła i marmoladę (`en:jams` + `en:fruit-preserves`).** Powidła śliwkowe w wypiekach zachowują się inaczej niż dżem.
- **„Bulion” obejmuje kostki, bulion w proszku i przyprawę warzywną typu Vegeta (`en:broths`).** Vegeta to raczej przyprawa niż bulion; wszystkie flagi diety to `"maybe"`, bo bulion bywa mięsny albo warzywny.
- **„Mieszanka warzyw” (`en:mixed-vegetables`) i włoszczyzna (`en:mixtures-of-vegetables-for-broth`) są osobne; mieszanka wyklucza tagi włoszczyzny.** „Warzywa na patelnię” trafiają w mieszankę, choć sekcja 17.1 uznała je za produkt spoza słownika.
- **Seler to seler korzeniowy (`en:celeriac`); ogólny `en:celery` nie jest pozycją.** Produkt z samym `en:celery` trafi do węzła niejednoznacznego.
- **Oliwa ma `staple: true` (`en:olive-oils`).** Instrukcja wymieniała tylko olej; oliwę uznałem za „podobną”.
- **Celowo pominięte:** wino do gotowania (instrukcja odrzuca alkohole), sos pomidorowy z półki (zakaz `en:tomato-sauces`), skrobia kukurydziana (brak tagu), ogólna „kasza”, dziczyzna, mieszanki przypraw (do kurczaka, gyrosa, piernika), lubczyk i kabanosy. Każdą z nich przepis może potrzebować.

## Wątpliwe excludeTags i excludeWords

- **Mięso domyślnie wyklucza też `en:cooked-meats`, `en:marinated-meats`, `en:meats-in-sauce`, `en:breaded-products` (poza listą wymaganą).** Walidator wymagał `en:cooked-meats`, bo setki potomków wołowiny i wieprzowiny to mięso pieczone lub gotowane.
- **Marynowane mięso surowe (np. udka w marynacie do grilla) jest odrzucane przez `en:marinated-meats` i słowa „marynowany/-a/-e”.** Dla przepisu na grilla to może być dobry produkt.
- **Domyślne słowa wykluczające mięso, „plastr” i „plaster”, działają jako przedrostek.** Odrzucą też surowy „filet w plastrach”. Dodałem je dla wędlin („Polędwica z kurczaka w plastrach”).
- **`excludeWords` dopasowuje przedrostek słowa.** „sok” wytnie też „soku”, „sos” — „sosem”. Ułatwia to odmianę, ale może wyciąć za dużo; walidator tego nie sprawdza.
- **Warzywa, owoce i grzyby domyślnie wykluczają `en:canned-foods`, `en:pickles`, `en:dried-products`, `en:chips-and-fries`, `en:prepared-vegetables`.** Wyjątkiem są pozycje, które same pod nimi leżą (pomidory z puszki, ogórek kiszony, grzyby suszone). Skutek: puszka pieczarek nie spełni „pieczarek”, a mrożone gotowane warzywa (`en:prepared-vegetables`) nie spełnią warzywa.
- **Mleko obejmuje mleko bez laktozy i mleko z innych zwierząt (kozie, owcze).** Kozie mleko spełni przepis na „mleko”.
- **„Ryba” (`en:fishes`) wyklucza śledzie, anchois, surimi i przetwory, ale nie pstrąga wędzonego z samym `en:trouts`.** Wędzone bez tagu `en:smoked-fishes` odcina tylko słowo „wędzony”.
- **Kiełbasa wyklucza parówki i kaszankę (`en:frankfurter-sausages`, `en:black-pudding`).** Przepis na „kiełbasę” nie zostanie spełniony parówkami.

## Flagi diety

Każda flaga to `true`, `false` albo `"maybe"`. Zasada: `"maybe"` tylko wtedy, gdy w polskim sklepie są w tej kategorii produkty z obu stron i z samej kategorii nie da się tego rozstrzygnąć. Tam, gdzie OFF pisze `maybe` z ostrożności, a praktycznie każdy produkt jest po jednej stronie, zostaje `true`/`false`.

- **`vegetarian: "maybe"` (podpuszczka zwierzęca albo mikrobiologiczna):** ser, mozzarella, feta, ser kozi, camembert, ser pleśniowy, halloumi, ser topiony, twaróg, serek wiejski, skyr. Parmezan zostaje `false`, bo DOP wymaga podpuszczki cielęcej. Kefir, serek kremowy, mascarpone i ricotta zostają `true`, bo ścina je kwas lub temperatura, nie podpuszczka.
- **Wegetariańskie i wegańskie `"maybe"`:** pesto (ser albo wersja wegańska), pasta curry (tajska z pastą krewetkową albo indyjska bez), bulion (mięsny albo warzywny).
- **`vegan: "maybe"`:** makaron ogólny, tagliatelle, płaty lasagne, makaron chiński (z jajkiem albo bez), bułka, bułka tarta (mleko), ciasto francuskie (masło albo margaryna), margaryna (serwatka), czekolada gorzka (tłuszcz mleczny).
- **`lactoseFree: "maybe"`:** mleko i jogurt naturalny (obejmują wersje bez laktozy), ser (dojrzewające prawie bez laktozy, świeże z laktozą), margaryna, czekolada gorzka, ciasto francuskie, bulion.
- **`glutenFree: "maybe"`:** kiełbasa, parówka, kaszanka, proszek do pieczenia, miso (ryżowe albo jęczmienne), płatki owsiane (zanieczyszczenie). Sos sojowy, teriyaki, hoisin i surimi zostają `false`, bo wersje bez glutenu to wyjątek.
- **Zostaje `true` mimo `maybe` w OFF:** cukier (w Polsce buraczany, bez węgla kostnego), dżem, ketchup, musztarda, koncentrat pomidorowy, sosy ostry, barbecue i sojowy, ajwar, mirin, chleb, tortilla, pita, ciasto filo, spaghetti i penne. Pełna lista: `npm run validate:vocab -- --verbose | grep diet:`.
- **Konsekwencja dla przepisów (prompt B i aplikacja):** dieta przepisu musi być trójstanowa. Przepis jest wegetariański, gdy wszystkie składniki mają `true`; „może wegetariański”, gdy żaden nie ma `false`, a któryś ma `"maybe"`. Kolumna `is_vegetarian INTEGER` z sekcji 15 pomieści 0/1/2, ale trzeba to zapisać w poradniku.
- **Makaron jajeczny miał `vegan: true`, a OFF mówi `no`.** Poprawione na `false`.
- **Niepewne powiązania `offIngredient`:** wątróbka → `en:liver`, mleko skondensowane → `en:evaporated-milk` (pozycja obejmuje też słodzone), makaron chiński → `en:udon`, soda oczyszczona → `en:e500ii`, ksylitol → `en:e967`. Flagi diety się zgadzają, ale łącznik może myląco wskazywać na dodatek E.

## Kolizje i bliskie kolizje form

Walidator nie znajduje żadnej formy w dwóch pozycjach. Bliskie przypadki, w których decyduje reguła najdłuższej frazy lub pierwszego rzeczownika:

- **Gołe formy w pozycjach ogólnych:** „mąka” → mąka pszenna, „kapusta” → kapusta biała, „olej” → olej rzepakowy/słonecznikowy, „ryż”, „makaron”, „ser”, „fasola”, „cukier”, „ocet”, „grzyby”, „orzechy”. Każda inna mąka, kapusta czy olej musi mieć frazę dłuższą, a odpowiednie przymiotniki są w `excludeWords` pozycji ogólnej.
- **„papryka” (warzywo) i „papryka mielona/słodka/wędzona” (przyprawa).** Rozdziela je tylko fraza; w nazwie „Papryka słodka mielona 20 g” zadziała, w „Papryka czerwona mielona” też, bo „mielona” jest w `excludeWords` warzywa.
- **„kurka” to forma kurek (grzyby), a marka „Jaja moja kurka” ją zawiera.** Wygrywa pierwszy rzeczownik („jaja”), ale bez niego nazwa wskaże grzyby.
- **„oliwa z oliwek” zawiera formę oliwek, „masło orzechowe” — masła, „mleko kokosowe” — mleka, „sok z cytryny” — cytryny, „pestki dyni” — dyni.** Działa dzięki najdłuższej frazie i `excludeWords` w pozycjach krótszych.
- **Słowa krótkie i wieloznaczne:** „por” / „pora” (też „pora roku”), „pity” (też czasownik), „granat” (kolor), „mule”, „jaś”. Najlepiej sprawdzić je na tabeli słów z 15.3 przed wydaniem.
- **Celowo nie dodałem form „filet”, „pierś”, „drób”, „pasta”, „stek”.** Przykład pozycji „kurczak” w sekcji 4 ma „filet” i „pierś” jako formy, ale kolidowałyby z indykiem i rybami. Zamiast nich są frazy („filet z kurczaka”, „pierś z indyka”). Sekcję 4 poradnika warto poprawić.
- **„papryczka”/„papryczki” należą do chili.** Papryczki słodkie (np. piquillo) trafią przez to w chili.

## Walidator i potok

- Bardzo szerokie pozycje (ponad 100 potomków): ser (618), ryba (375), olej (220), makaron (214), chleb (171), oliwa (149), kiełbasa (135), wieprzowina (123), orzechy (118), miód (105), wołowina (100). Szerokość wynika z węzłów geograficznych i wariantów przygotowania, a ryzyko przetworów zamykają `excludeTags`. Warto przejrzeć listę z `npm run validate:vocab -- --verbose`.
- `data/ambiguous-nodes.json` ma 156 węzłów. Większość to wysokie gałęzie (`en:plant-based-foods`, `en:condiments`). Aplikacja potrzebuje zapewne tylko tych z `generalEntry` albo z 2–10 pozycjami.
- Pole `broaderThan` to moje rozszerzenie schematu: zapisuje świadomą decyzję „pozycja A jest ogólniejsza niż B”, której wymaga reguła walidatora o przodkach. Trafia do `vocabulary.json`.
- Formy pisałem ręcznie, bez Morfeusza; pominięte są rzadkie przypadki (wołacz, część celownika). Warto je porównać z analizatorem morfologicznym (sekcja 4, krok 4).
