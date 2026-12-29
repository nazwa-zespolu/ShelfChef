# Walidacja przepisów

Wygenerowane przez `npm run validate` z `data/recipes.jsonl`. Reguły: sekcja 7 `recipe_module/recipe-dataset.md`.

**Przepisy: 190, bez błędów: 190, z błędami: 0.** Pominięte dania: 2. Ostrzeżenia: 7. Dania bez przepisu: 1843.

## Błędy

Brak.

## Ostrzeżenia

| reguła | zgłoszenia | przepisy |
| --- | --- | --- |
| składnik nienazwany w krokach | 5 | 5 |
| możliwy duplikat (Jaccard) | 2 | 2 |

| przepis | reguła | szczegóły |
| --- | --- | --- |
| `udka-kacze-duszone-z-czerwona-kapusta` | składnik nienazwany w krokach | kaczka |
| `zapiekanka-z-pieczarkami-i-mozzarella` | składnik nienazwany w krokach | bagietka |
| `mus-czekoladowy` | składnik nienazwany w krokach | czekolada gorzka |
| `kruche-ciasteczka-maslane` | składnik nienazwany w krokach | jajko |
| `blondie-z-ciecierzycy` | składnik nienazwany w krokach | czekolada gorzka |
| `curry-z-kalafiorem-i-ciecierzyca` | możliwy duplikat (Jaccard) | 0.82 z curry-z-dynia-i-ciecierzyca, ten sam posiłek |
| `placuszki-dyniowe-z-cynamonem` | możliwy duplikat (Jaccard) | 0.80 z muffiny-dyniowe, ten sam posiłek |

## Pominięte dania

- `tatar-wolowy`: danie z surowego mięsa i surowego żółtka, nie da się go zrobić według zasad bezpieczeństwa
- `ceviche`: danie z surowej ryby

## Najbardziej podobne pary

Indeks Jaccarda na składnikach wymaganych. Pary od progu 0.8 są w ostrzeżeniach.

| para | Jaccard | ten sam posiłek |
| --- | --- | --- |
| `curry-z-kalafiorem-i-ciecierzyca` / `curry-z-dynia-i-ciecierzyca` | 0.82 | tak |
| `placuszki-dyniowe-z-cynamonem` / `muffiny-dyniowe` | 0.80 | tak |
| `salatka-jarzynowa` / `roladki-z-szynki-z-salatka-jarzynowa` | 0.75 | tak |
| `piers-z-kurczaka-w-panierce` / `paluszki-rybne-domowe` | 0.75 | nie |
| `panini-z-mozzarella-i-pesto` / `panini-z-salami-i-mozzarella` | 0.71 | tak |

## Flagi diety

Liczone ze słownika, tylko ze składników wymaganych. „Sprawdź” to `maybe` (zależy od produktu). Gwiazdka: składnik opcjonalny z listy zmienia wynik.

| flaga | tak | sprawdź | nie |
| --- | --- | --- | --- |
| wegetariańskie | 57 | 27 | 106 |
| wegańskie | 31 | 3 | 156 |
| bez glutenu | 80 | 16 | 94 |
| bez laktozy | 81 | 23 | 86 |

| przepis | wegetariańskie | wegańskie | bez glutenu | bez laktozy |
| --- | --- | --- | --- | --- |
| `owsianka-z-jablkiem-i-cynamonem` | tak | nie | sprawdź | sprawdź |
| `syrniki` | sprawdź | nie | nie | nie |
| `szakszuka` | tak | nie | tak | tak |
| `jajka-po-turecku-z-jogurtem` | tak | nie | tak* | nie |
| `halloumi-z-pomidorami-i-awokado` | sprawdź | nie | tak* | nie |
| `fasola-z-boczkiem-i-jajkiem-na-grzance` | nie | nie | nie | tak |
| `jaglanka-z-maslem-orzechowym-i-bananem` | tak | tak | tak | tak |
| `placki-z-serem-zoltym-i-szczypiorkiem` | sprawdź | nie | nie | sprawdź* |
| `rosol-z-kurczaka-z-makaronem` | nie | nie | nie | tak |
| `kotlet-schabowy-z-ziemniakami-i-mizeria` | nie | nie | nie | nie |
| `zrazy-wolowe-zawijane-z-kasza-gryczana` | nie | nie | nie | tak |
| `pulpety-w-sosie-koperkowym` | nie | nie | nie | nie |
| `udka-kacze-duszone-z-czerwona-kapusta` | nie | nie | tak | tak |
| `watrobka-drobiowa-w-sosie-smietanowym-z-ryzem` | nie | nie | nie | nie |
| `losos-teriyaki-z-ryzem` | nie | nie | nie | tak |
| `pulpety-z-mintaja-w-sosie-pomidorowym` | nie | nie | nie | tak |
| `barszcz-ukrainski` | tak | tak | tak | tak |
| `pierogi-ruskie` | sprawdź | nie | nie | nie |
| `kapusta-kiszona-z-grochem` | tak | tak | tak | tak |
| `zupa-z-czerwonej-soczewicy-po-turecku` | tak | tak | tak | tak |
| `curry-z-kalafiorem-i-ciecierzyca` | tak | tak | tak | tak |
| `risotto-z-grzybami` | nie | nie | sprawdź | nie |
| `spaghetti-carbonara` | nie | nie | nie | tak |
| `lasagne-z-warzywami` | sprawdź* | nie | nie | nie |
| `peczotto-z-grzybami` | sprawdź* | nie | nie | nie |
| `fasolka-po-bretonsku` | nie | nie | sprawdź | tak |
| `gulasz-z-indyka-z-papryka` | nie | nie | nie | tak |
| `brokuly-z-tofu-po-chinsku` | tak | tak | nie | tak |
| `kuskus-z-jagniecina` | nie | nie | nie | tak |
| `pad-thai-z-krewetkami` | nie | nie | tak | tak |
| `salatka-grecka` | sprawdź | nie | tak | nie |
| `salatka-jarzynowa` | tak | nie | tak | tak |
| `tabbouleh` | tak | tak | nie | tak |
| `salatka-z-tunczykiem-jajkiem-i-oliwkami` | nie | nie | tak | tak |
| `sledz-w-oleju-z-cebula` | nie | nie | tak | tak |
| `lodeczki-z-cykorii-z-twarozkiem` | sprawdź | nie | tak | nie |
| `salatka-z-czarna-fasola-i-mango` | tak | tak | tak | tak |
| `placki-z-porem-i-feta` | sprawdź | nie | nie | nie |
| `zapiekanka-z-pieczarkami-i-mozzarella` | sprawdź | nie | nie | nie |
| `jajka-faszerowane` | tak | nie | tak | tak |
| `kasza-gryczana-z-boczkiem-i-cebula` | nie | nie | tak | tak |
| `racuchy-na-kefirze-z-jablkami` | tak | nie | nie | nie |
| `ciasto-marchewkowe` | tak | nie | nie | tak |
| `placuszki-dyniowe-z-cynamonem` | tak | nie | nie | sprawdź |
| `mus-czekoladowy` | tak | nie | tak | nie |
| `kruche-ciasteczka-maslane` | tak | nie | nie | nie |
| `blondie-z-ciecierzycy` | tak | tak* | sprawdź | tak* |
| `pudding-ryzowy-z-mango` | tak | tak | tak | tak |
| `cebularze-lubelskie` | tak | tak | nie | tak |
| `kabanosy-w-ciescie-francuskim` | nie | nie | nie | sprawdź |
| `golonka-pieczona-w-piwie` | nie | nie | nie | tak |
| `krolik-duszony-w-winie-z-warzywami` | nie | nie | nie | sprawdź |
| `dorsz-w-ciescie-piwnym` | nie | nie | nie | tak |
| `mule-w-bialym-winie` | nie | nie | tak* | nie |
| `risotto-z-kielbasa-i-czerwonym-winem` | nie | nie | sprawdź | nie |
| `chorizo-w-czerwonym-winie` | nie | nie | tak* | tak |
| `szakszuka-z-halloumi` | sprawdź | nie | tak | nie |
| `krupnik` | sprawdź | sprawdź | nie | sprawdź |
| `kopytka-z-maslem-i-bulka-tarta` | tak | nie | nie | nie |
| `losos-pieczony-z-cytryna-i-koperkiem` | nie | nie | tak | tak |
| `gazpacho` | tak | tak | nie | tak |
| `burrito-z-batatami-i-fasola` | sprawdź | nie | nie | sprawdź |
| `sernik-krakowski` | sprawdź | nie | nie | nie |
| `dal-ze-szpinakiem` | tak | tak | tak | tak |
| `kotlet-de-volaille` | nie | nie | nie | nie |
| `piers-z-kurczaka-w-panierce` | nie | nie | nie | tak* |
| `udka-z-kurczaka-pieczone-z-ziemniakami` | nie | nie | tak | tak |
| `risotto-z-porem` | nie | nie | sprawdź | nie |
| `zupa-serowa-z-porem-i-miesem-mielonym` | nie | nie | sprawdź | nie |
| `makaron-z-porem-i-lososiem` | nie | nie | nie | nie |
| `salatka-z-pora-z-jajkiem-i-kukurydza` | tak | nie | tak | sprawdź |
| `por-w-winegrecie` | tak | tak | tak | tak |
| `por-zapiekany-z-serem` | sprawdź | nie | nie | nie |
| `salatka-z-porem-i-szynka` | nie | nie | tak | nie |
| `por-z-grilla-z-sosem-romesco` | tak | tak | tak | tak |
| `barszcz-czerwony-z-uszkami` | tak | sprawdź | nie | tak |
| `botwinka-z-jajkiem` | sprawdź | nie | sprawdź | nie |
| `chlodnik-litewski` | tak | nie | tak | nie |
| `buraczki-zasmazane-do-schabowego` | tak | nie | nie | nie |
| `risotto-z-burakami-i-kozim-serem` | sprawdź | nie | sprawdź | nie |
| `kotlety-z-burakow-i-kaszy` | tak | nie | nie | tak |
| `salatka-z-pieczonych-burakow-i-fety` | sprawdź | nie | tak | nie |
| `sledz-pod-pierzynka` | nie | nie | tak | tak |
| `cwikla-z-chrzanem` | tak | tak | tak | tak |
| `carpaccio-z-buraka` | nie | nie | tak | tak |
| `hummus-z-buraka` | tak | tak | tak | tak |
| `winegret-z-burakow` | tak | tak | tak | tak |
| `risotto-z-dynia` | nie | nie | sprawdź | nie |
| `curry-z-dynia-i-ciecierzyca` | tak | tak | tak | tak |
| `makaron-z-dynia-i-szalwia` | nie | nie | nie | nie |
| `gulasz-z-dynia-i-wolowina` | nie | nie | sprawdź | sprawdź |
| `dynia-faszerowana-miesem-i-ryzem` | nie | nie | tak | sprawdź |
| `gnocchi-dyniowe` | nie | nie | nie | nie |
| `dynia-pieczona-z-feta` | sprawdź | nie | tak | nie |
| `salatka-z-pieczona-dynia-i-kasza` | tak | nie | nie | tak |
| `placki-dyniowe` | tak | nie | nie | tak* |
| `dynia-pieczona-z-kurczakiem` | nie | nie | tak | tak |
| `hummus-dyniowy` | tak | tak | tak | tak |
| `tarta-z-dynia-i-kozim-serem` | sprawdź | nie | nie | nie |
| `ciasto-dyniowe` | tak | nie | nie | nie |
| `muffiny-dyniowe` | tak | nie | nie | tak* |
| `chlebek-dyniowy` | tak | nie | nie | nie |
| `dynia-marynowana-w-occie` | tak | tak | tak | tak |
| `sernik-dyniowy` | sprawdź | nie | tak | nie |
| `curry-z-batatami-i-szpinakiem` | tak | tak | tak | tak |
| `zupa-krem-z-batatow` | sprawdź | sprawdź* | sprawdź | sprawdź* |
| `bataty-faszerowane-fasola` | sprawdź | nie | tak | sprawdź |
| `ravioli-z-ricotta` | nie | nie | nie | nie |
| `lasagne-z-ricotta-i-miesem` | nie | nie | nie | nie |
| `kurczak-faszerowany-ricotta-i-szynka` | nie | nie | tak | nie |
| `gnudi-z-ricotty` | nie | nie | nie | nie |
| `muszle-makaronowe-nadziewane-ricotta-i-miesem` | nie | nie | nie | nie |
| `cannoli` | sprawdź | nie | nie | nie |
| `sernik-z-ricotty` | tak | nie | tak | nie |
| `ciasto-cytrynowe-z-ricotta` | tak | nie | nie | nie |
| `paczki-z-ricotty` | tak | nie | nie | nie |
| `ricotta-pieczona-z-miodem` | tak | nie | tak | nie |
| `pizza-z-mozzarella-i-szynka` | nie | nie | nie | nie |
| `kurczak-po-parmensku` | nie | nie | nie | nie |
| `makaron-zapiekany-z-mozzarella` | nie | nie | nie | nie |
| `kotlety-z-mozzarella-w-srodku` | nie | nie | nie | nie |
| `gnocchi-zapiekane-z-pomidorami-i-mozzarella` | nie | nie | nie | nie |
| `calzone-z-szynka-i-mozzarella` | nie | nie | nie | nie |
| `pulpety-nadziewane-mozzarella` | nie | nie | nie | nie |
| `panini-z-mozzarella-i-pesto` | sprawdź | nie | nie | nie |
| `bruschetta-z-mozzarella-i-szynka` | nie | nie | nie | nie |
| `salatka-z-mozzarella-i-brzoskwinia` | sprawdź | nie | tak | nie |
| `ryba-po-grecku` | nie | nie | nie | tak |
| `ryba-smazona-z-frytkami-i-surowka` | nie | nie | nie | tak |
| `zupa-rybna` | nie | nie | tak | nie |
| `ryba-pieczona-w-folii-z-warzywami` | nie | nie | tak | nie |
| `fish-and-chips` | nie | nie | nie | tak |
| `curry-rybne-z-mlekiem-kokosowym` | nie | nie | tak | tak |
| `ryba-w-sosie-koperkowym-z-ziemniakami` | nie | nie | nie | nie |
| `paluszki-rybne-domowe` | nie | nie | nie | tak* |
| `tacos-rybne-z-kapusta` | nie | nie | nie | nie |
| `kotlety-rybne` | nie | nie | nie | sprawdź |
| `ryba-w-galarecie` | nie | nie | tak | tak |
| `ryba-z-pieca-z-pomidorami-i-oliwkami` | nie | nie | tak | tak |
| `omlet-z-lososiem-i-szpinakiem` | nie | nie | tak | nie |
| `kanapki-z-pasta-z-pieczonego-lososia` | nie | nie | nie | nie |
| `placki-ziemniaczane-z-lososiem-i-smietana` | nie | nie | nie | nie |
| `bajgle-z-lososiem-i-twarozkiem` | nie | nie | nie | nie |
| `jajka-w-koszulce-z-lososiem-na-grzance` | nie | nie | nie | nie |
| `losos-w-sosie-smietanowym-ze-szpinakiem` | nie | nie | tak | nie |
| `makaron-z-lososiem-i-brokulami` | nie | nie | nie | tak |
| `bulki-z-szynka-i-jajkiem-zapiekane` | nie | nie | nie | nie |
| `nalesniki-z-szynka-i-pieczarkami` | nie | nie | nie | sprawdź |
| `jajka-zapiekane-w-szynce` | nie | nie | tak | sprawdź |
| `makaron-z-szynka-i-brokulem-w-sosie-serowym` | nie | nie | nie | nie |
| `ziemniaki-zapiekane-z-szynka-i-porem` | nie | nie | tak | nie |
| `risotto-z-szynka-i-groszkiem` | nie | nie | sprawdź | nie |
| `szynka-pieczona-w-miodzie-i-musztardzie` | nie | nie | tak | tak |
| `kluski-z-szynka-i-kapusta` | nie | nie | nie | nie |
| `salatka-z-szynka-jajkiem-i-groszkiem` | nie | nie | tak | tak |
| `roladki-z-szynki-z-salatka-jarzynowa` | nie | nie | tak | tak |
| `szynka-w-galarecie` | nie | nie | sprawdź | sprawdź |
| `zapiekanka-z-bagietki-z-szynka-i-serem` | nie | nie | nie | nie |
| `tortilla-z-szynka-i-warzywami` | nie | nie | nie | nie |
| `melon-z-szynka-parmenska` | nie | nie | tak | tak |
| `salatka-makaronowa-z-salami` | nie | nie | nie | nie |
| `panini-z-salami-i-mozzarella` | nie | nie | nie | nie |
| `zapiekanka-z-salami-i-pieczarkami` | nie | nie | nie | sprawdź |
| `tortilla-z-salami-i-serem` | nie | nie | nie | sprawdź* |
| `omlet-z-salami-i-pomidorami` | nie | nie | tak | nie |
| `deska-wedlin-i-serow` | nie | nie | nie | nie |
| `fasola-biala-z-tunczykiem-i-cebula` | nie | nie | tak | tak |
| `pasta-z-bialej-fasoli-z-suszonymi-pomidorami` | tak | tak | tak* | tak |
| `fasola-biala-na-grzankach-z-szynka` | nie | nie | nie | nie |
| `salatka-z-bialej-fasoli-i-pomidorow` | tak | tak | tak | tak |
| `fasola-biala-z-szalwia-i-czosnkiem` | tak | tak | tak | tak |
| `fasola-biala-z-kielbasa-z-patelni` | nie | nie | sprawdź | tak |
| `chili-sin-carne` | tak | tak | tak | tak |
| `rajma` | tak | tak | tak | tak |
| `czerwona-fasola-z-ryzem-po-karaibsku` | tak | tak | tak | tak |
| `zupa-z-czerwonej-fasoli-z-kielbasa` | nie | nie | sprawdź | sprawdź |
| `lobio` | tak | tak | tak | tak |
| `gulasz-z-czerwonej-fasoli-z-wieprzowina` | nie | nie | tak | tak |
| `salatka-z-czerwonej-fasoli-kukurydzy-i-kurczaka` | nie | nie | tak | sprawdź |
| `nachos-z-czerwona-fasola-i-miesem` | nie | nie | nie | sprawdź* |
| `tortilla-z-czerwona-fasola-i-serem` | sprawdź | nie | nie | sprawdź |
| `burgery-z-czerwonej-fasoli` | tak | nie | nie | tak |
| `salatka-z-czerwonej-fasoli-i-ogorka-kiszonego` | tak | tak | tak | tak |
| `zupa-z-czarnej-fasoli` | tak | tak* | tak | tak* |
| `czarna-fasola-z-ryzem-i-wieprzowina` | nie | nie | tak | tak |
| `enchiladas-z-czarna-fasola-i-kurczakiem` | nie | nie | nie | sprawdź* |
| `potrawka-z-kurczaka-z-ryzem` | nie | nie | nie | nie |
| `kurczak-w-sosie-smietanowo-pieczarkowym` | nie | nie | tak | nie |
| `kurczak-tikka-masala` | nie | nie | tak | nie |
| `kurczak-curry-z-mlekiem-kokosowym` | nie | nie | tak | tak |

<!-- poniżej: część ręczna, npm run validate jej nie nadpisuje -->
