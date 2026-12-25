# Walidacja przepisów

Wygenerowane przez `npm run validate` z `data/recipes.jsonl`. Reguły: sekcja 7 `recipe_module/recipe-dataset.md`.

**Przepisy: 64, bez błędów: 64, z błędami: 0.** Pominięte dania: 1. Ostrzeżenia: 5. Dania bez przepisu: 1970.

## Błędy

Brak.

## Ostrzeżenia

| reguła | zgłoszenia | przepisy |
| --- | --- | --- |
| składnik nienazwany w krokach | 5 | 5 |

| przepis | reguła | szczegóły |
| --- | --- | --- |
| `udka-kacze-duszone-z-czerwona-kapusta` | składnik nienazwany w krokach | kaczka |
| `zapiekanka-z-pieczarkami-i-mozzarella` | składnik nienazwany w krokach | bagietka |
| `mus-czekoladowy` | składnik nienazwany w krokach | czekolada gorzka |
| `kruche-ciasteczka-maslane` | składnik nienazwany w krokach | jajko |
| `blondie-z-ciecierzycy` | składnik nienazwany w krokach | czekolada gorzka |

## Pominięte dania

- `tatar-wolowy`: danie z surowego mięsa i surowego żółtka, nie da się go zrobić według zasad bezpieczeństwa

## Najbardziej podobne pary

Indeks Jaccarda na składnikach wymaganych. Próg 0.8: ten sam posiłek to błąd, inny to ostrzeżenie.

| para | Jaccard | ten sam posiłek |
| --- | --- | --- |
| `szakszuka` / `szakszuka-z-halloumi` | 0.64 | tak |
| `risotto-z-grzybami` / `risotto-z-kielbasa-i-czerwonym-winem` | 0.60 | tak |
| `zrazy-wolowe-zawijane-z-kasza-gryczana` / `kasza-gryczana-z-boczkiem-i-cebula` | 0.55 | nie |
| `ciasto-marchewkowe` / `placuszki-dyniowe-z-cynamonem` | 0.55 | tak |
| `syrniki` / `racuchy-na-kefirze-z-jablkami` | 0.50 | nie |

## Flagi diety

Liczone ze słownika, tylko ze składników wymaganych. „Sprawdź” to `maybe` (zależy od produktu). Gwiazdka: składnik opcjonalny z listy zmienia wynik.

| flaga | tak | sprawdź | nie |
| --- | --- | --- | --- |
| wegetariańskie | 24 | 14 | 26 |
| wegańskie | 13 | 1 | 50 |
| bez glutenu | 25 | 5 | 34 |
| bez laktozy | 35 | 7 | 22 |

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

<!-- poniżej: część ręczna, npm run validate jej nie nadpisuje -->
