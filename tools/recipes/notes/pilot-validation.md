# Walidacja przepisów

Wygenerowane przez `npm run validate` z `data/recipes.pilot.jsonl`. Reguły: sekcja 7 `recipe_module/recipe-dataset.md`.

**Przepisy: 50, bez błędów: 50, z błędami: 0.** Ostrzeżenia: 9. Dania bez przepisu: 0.

## Błędy

Brak.

## Ostrzeżenia

| reguła | zgłoszenia | przepisy |
| --- | --- | --- |
| składnik nienazwany w krokach | 9 | 9 |

| przepis | reguła | szczegóły |
| --- | --- | --- |
| `udka-kacze-duszone-z-czerwona-kapusta` | składnik nienazwany w krokach | kaczka |
| `losos-teriyaki-z-ryzem` | składnik nienazwany w krokach | sól |
| `spaghetti-carbonara` | składnik nienazwany w krokach | sól |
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

## Poprawki po pierwszym przebiegu

Przepisy powstały przed walidatorem, więc pierwszy przebieg pokazuje prompt bez podpowiedzi. Wynik: **41 z 50 przeszło od razu, 9 nie przeszło (11 zgłoszeń)**. Po jednej rundzie poprawek: 50 z 50. Pełny raport z pierwszego przebiegu jest w historii gita, w commicie „recipe validator (npm run validate), first-pass pilot report”.

Wszystkie 11 zgłoszeń to reguła „składnik spoza listy”. **Żadne nie było naprawdę brakującym składnikiem.** Schemat, liczba składników i kroków, `timeMin`, kotwica i Jaccard: 0 błędów (najwyższe podobieństwo 0,55 przy progu 0,8).

| przyczyna | zgłoszenia | przepisy | poprawka |
| --- | --- | --- | --- |
| skrócona nazwa: „kapustę” zamiast „kapustę czerwoną/kiszoną”, „kasza” zamiast „kasza jęczmienna” | 5 | 3: `udka-kacze…`, `kapusta-kiszona-z-grochem`, `peczotto-z-grzybami` | pełna nazwa w kroku |
| „odparuje woda” z grzybów | 2 | 2: `risotto-z-grzybami`, `zapiekanka-z-pieczarkami…` | „odparuje sok” |
| porównanie „wielkości orzecha włoskiego” | 1 | `pulpety-w-sosie-koperkowym` | średnica w cm |
| słownik: „piórka” to forma penne | 1 | `zrazy-wolowe…` | „w paski” |
| słownik: „pudding” to forma budyniu | 1 | `pudding-ryzowy-z-mango` | „całość” |
| słownik: „bułka tarta” nie ma formy „bułce tartej” | 1 | `kotlet-schabowy…` | przebudowane zdanie |

Trzy pierwsze przyczyny dotyczą promptu, trzy ostatnie słownika. W tych trzech przepis był dobry, a zmieniłem go tylko po to, żeby przeszedł.

### Błędy, których walidator nie wykrył

Znalazłem je, czytając przepisy jeszcze raz. Poprawione w osobnym commicie, w 8 przepisach, po jednym razie.

| błąd | przepisy | poprawka |
| --- | --- | --- |
| zamiennik wymaga innego czasu lub techniki (7 zamienników) | `zrazy-wolowe…`, `kasza-gryczana…` (gryczana → jęczmienna), `kuskus-z-jagniecina` (kuskus → bulgur, jagnięcina → wołowina), `tabbouleh` (bulgur → komosa), `brokuly-z-tofu…` (ryż → makaron), `barszcz-ukrainski` (biała → pekińska) | usunięte z `substitutes` |
| krok opiera się na składniku z `required: false` | `halloumi-z-pomidorami-i-awokado` (smarowanie opcjonalnego chleba) | krok działa bez chleba |
| `timeMin` krótszy niż suma kroków: 130 min, a pieczenie dwóch blach nie było doliczone | `cebularze-lubelskie` | 150 min |

Nie poprawiałem trzech kroków z 4 zdaniami zamiast najwyżej 3 (`udka-kacze…` krok 2, `lasagne-z-warzywami` krok 4, `salatka-jarzynowa` krok 1), z 246 kroków w pierwszym przebiegu.

### Ostrzeżenia, które zostały

9 ostrzeżeń „składnik nienazwany w krokach” to fałszywe alarmy. Krok mówi o składniku inaczej: „osolona woda”, „żółtko”, „czekolada”, „udka”, „bagietkach”.
