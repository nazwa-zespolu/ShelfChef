# Słownik składników: do ręcznej decyzji

Stan na 2026-12-09: 327 pozycji, walidator przechodzi bez błędów (`npm run validate:vocab`). Każda pozycja poniżej to decyzja, którą podjąłem sam, a która zmienia przepisy albo rozpoznawanie. Warto, żeby ktoś ją potwierdził albo odwrócił. Identyfikatory pozycji podaję w nawiasach.

## Granulacja

- **Mięso mielone, wątróbka i żołądki to osobne pozycje (`en:ground-meats`, `en:chicken-liver`, `en:gizzards`); pozycje gatunkowe wykluczają ich tagi (`excludeTags`), zamiast być ich „przodkiem”.** Paczka mielonego z kurczaka nie spełni więc przepisu na „kurczaka”. To świadomy wybór, bo z mielonego nie zrobi się dania z fileta, ale odwraca on domyślne zachowanie taksonomii.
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
- **„Bulion” obejmuje kostki, bulion w proszku i przyprawę warzywną typu Vegeta (`en:broths`).** Vegeta to raczej przyprawa niż bulion; flagi diety ustawiłem pesymistycznie (nie wegetariańskie, z glutenem i laktozą).
- **„Mieszanka warzyw” (`en:mixed-vegetables`) i włoszczyzna (`en:mixtures-of-vegetables-for-broth`) są osobne; mieszanka wyklucza tagi włoszczyzny.** „Warzywa na patelnię” trafiają w mieszankę, choć sekcja 17.1 uznała je za produkt spoza słownika.
- **Seler to seler korzeniowy (`en:celeriac`); ogólny `en:celery` nie jest pozycją.** Produkt z samym `en:celery` trafi do węzła niejednoznacznego.
- **Pozycje rozpoznawane tylko po nazwie: pietruszka (korzeń), mak, gochujang (`pl:korzen-pietruszki`, `pl:mak`, `pl:gochujang`).** Taksonomia nie ma dla nich węzła. Mają puste `offTags` i identyfikator `pl:`. Schemat z sekcji 4 tego nie przewiduje; aplikacja musi to obsłużyć albo trzeba je usunąć.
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

## Rozbieżności flag diety z ingredients.json

Porównanie robi walidator przez `offIngredient` (289/327 pozycji połączonych; 210 automatycznie, reszta ręcznie):

- **Pasta curry: u nas `vegetarian: false`, `vegan: false`; OFF (`en:curry-paste`) mówi `yes`/`yes`.** Tajskie pasty zwykle zawierają pastę krewetkową. Zostawiłem `false`, ale indyjskie pasty curry jej nie mają.
- **Makaron jajeczny miał `vegan: true`, a OFF mówi `no`.** Poprawione na `false`. Pozycja ogólna „makaron” zostaje `vegan: true`, choć obejmuje makaron jajeczny; dieta przepisu z „makaronem” może być przez to zbyt optymistyczna.
- **OFF ma `maybe` dla 52 pozycji, a my podaliśmy `true` albo `false`.** Pełna lista: `npm run validate:vocab -- --verbose | grep diet:`. Najważniejsze grupy:
  - sery, twaróg, kefir, skyr: OFF `vegetarian: maybe` (podpuszczka zwierzęca). U nas `true`, poza parmezanem (`false`, tradycyjnie podpuszczka cielęca). Wymaga decyzji, jak aplikacja traktuje wegetarian.
  - makarony, pieczywo, ciasto filo, tortilla, pita: OFF `vegan: maybe` (jajka, mleko, masło). U nas `true` dla pozycji ogólnych.
  - cukier, cukier puder, cukier waniliowy: OFF `vegan: maybe` (filtrowanie węglem kostnym). U nas `true`.
  - majonez, pesto, czekolada gorzka, sos worcestershire i ostrygowy: OFF `maybe`; u nas zdecydowanie `false` tam, gdzie składnik zwierzęcy jest w recepturze.
  - koncentrat pomidorowy, dżem, ketchup, musztarda, sosy sojowy, ostry, teriyaki, hoisin, barbecue, ajwar, mirin, miso: OFF `maybe`, u nas `true`.
- **Bez glutenu ustawiłem pesymistycznie:** kiełbasa, parówki, kaszanka, surimi, proszek do pieczenia, płatki owsiane, sos sojowy, teriyaki, hoisin, miso i bulion mają `glutenFree: false`. OFF tego nie podaje dla kategorii, więc nie ma z czym porównać.
- **Parmezan ma `lactoseFree: true` (ser długo dojrzewający), a pesto, czekolady i margaryna `lactoseFree: false`.**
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
