# Walidacja przepisów

Wygenerowane przez `npm run validate` z `data/recipes.pilot.jsonl`. Reguły: sekcja 7 `recipe_module/recipe-dataset.md`.

**Przepisy: 50, bez błędów: 41, z błędami: 9.** Ostrzeżenia: 11. Dania bez przepisu: 0.

## Błędy

| reguła | zgłoszenia | przepisy |
| --- | --- | --- |
| składnik spoza listy | 11 | 9 |

| przepis | reguła | szczegóły |
| --- | --- | --- |
| `kotlet-schabowy-z-ziemniakami-i-mizeria` | składnik spoza listy | krok 4: „bułce” → bułka |
| `zrazy-wolowe-zawijane-z-kasza-gryczana` | składnik spoza listy | krok 2: „piórka” → penne |
| `pulpety-w-sosie-koperkowym` | składnik spoza listy | krok 1: „orzecha włoskiego” → orzechy włoskie |
| `udka-kacze-duszone-z-czerwona-kapusta` | składnik spoza listy | krok 5: „kapuście” → kapusta biała |
| `udka-kacze-duszone-z-czerwona-kapusta` | składnik spoza listy | krok 6: „kapustę” → kapusta biała |
| `kapusta-kiszona-z-grochem` | składnik spoza listy | krok 5: „kapustę” → kapusta biała |
| `risotto-z-grzybami` | składnik spoza listy | krok 2: „woda” → woda |
| `peczotto-z-grzybami` | składnik spoza listy | krok 3: „kaszę” → kasza |
| `peczotto-z-grzybami` | składnik spoza listy | krok 4: „kasza” → kasza |
| `zapiekanka-z-pieczarkami-i-mozzarella` | składnik spoza listy | krok 2: „woda” → woda |
| `pudding-ryzowy-z-mango` | składnik spoza listy | krok 2: „pudding” → budyń |

## Ostrzeżenia

| reguła | zgłoszenia | przepisy |
| --- | --- | --- |
| składnik nienazwany w krokach | 11 | 11 |

| przepis | reguła | szczegóły |
| --- | --- | --- |
| `kotlet-schabowy-z-ziemniakami-i-mizeria` | składnik nienazwany w krokach | bułka tarta |
| `udka-kacze-duszone-z-czerwona-kapusta` | składnik nienazwany w krokach | kaczka |
| `losos-teriyaki-z-ryzem` | składnik nienazwany w krokach | sól |
| `spaghetti-carbonara` | składnik nienazwany w krokach | sól |
| `peczotto-z-grzybami` | składnik nienazwany w krokach | kasza jęczmienna |
| `brokuly-z-tofu-po-chinsku` | składnik nienazwany w krokach | sól |
| `zapiekanka-z-pieczarkami-i-mozzarella` | składnik nienazwany w krokach | bagietka |
| `kasza-gryczana-z-boczkiem-i-cebula` | składnik nienazwany w krokach | sól |
| `mus-czekoladowy` | składnik nienazwany w krokach | czekolada gorzka |
| `kruche-ciasteczka-maslane` | składnik nienazwany w krokach | jajko |
| `blondie-z-ciecierzycy` | składnik nienazwany w krokach | czekolada gorzka |

## Najbardziej podobne pary

Indeks Jaccarda na składnikach wymaganych. Próg 0.8: ten sam posiłek to błąd, inny to ostrzeżenie.

| para | Jaccard | ten sam posiłek |
| --- | --- | --- |
| `zrazy-wolowe-zawijane-z-kasza-gryczana` / `kasza-gryczana-z-boczkiem-i-cebula` | 0.55 | nie |
| `ciasto-marchewkowe` / `placuszki-dyniowe-z-cynamonem` | 0.55 | tak |
| `syrniki` / `racuchy-na-kefirze-z-jablkami` | 0.50 | nie |
| `watrobka-drobiowa-w-sosie-smietanowym-z-ryzem` / `pierogi-ruskie` | 0.50 | tak |
| `losos-teriyaki-z-ryzem` / `brokuly-z-tofu-po-chinsku` | 0.50 | tak |

## Flagi diety

Liczone ze słownika, tylko ze składników wymaganych. „Sprawdź” to `maybe` (zależy od produktu). Gwiazdka: składnik opcjonalny z listy zmienia wynik.

| flaga | tak | sprawdź | nie |
| --- | --- | --- | --- |
| wegetariańskie | 21 | 10 | 19 |
| wegańskie | 11 | 0 | 39 |
| bez glutenu | 20 | 4 | 26 |
| bez laktozy | 29 | 4 | 17 |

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

<!-- poniżej: część ręczna, npm run validate jej nie nadpisuje -->
