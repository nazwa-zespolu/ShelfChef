# Lista dań — statystyki

Wygenerowane przez `npm run dishes:stats` z `data/dishes.jsonl`. Siatka i ograniczenia: sekcja 5 `recipe_module/recipe-dataset.md`.

**2035 dań**, 151 kotwic, 322 komórek (śr. 6.3 dania na komórkę). Klasyki (`classic: true`): 715 (35.1%).

## Posiłki

| posiłek | dania | udział |
| --- | --- | --- |
| śniadanie | 204 | 10.0% |
| obiad | 852 | 41.9% |
| kolacja | 680 | 33.4% |
| przekąska-deser | 299 | 14.7% |

## Kuchnie

Polska i domowa razem: **1020 (50.1%)**, cel ok. 50%.

| kuchnia | dania | udział |
| --- | --- | --- |
| polska | 566 | 27.8% |
| domowa | 454 | 22.3% |
| włoska | 251 | 12.3% |
| francuska | 101 | 5.0% |
| amerykańska | 96 | 4.7% |
| chińska | 62 | 3.0% |
| grecka | 54 | 2.7% |
| hiszpańska | 50 | 2.5% |
| bliskowschodnia | 44 | 2.2% |
| brytyjska | 43 | 2.1% |
| meksykańska | 42 | 2.1% |
| indyjska | 41 | 2.0% |
| japońska | 35 | 1.7% |
| niemiecka | 26 | 1.3% |
| skandynawska | 20 | 1.0% |
| turecka | 19 | 0.9% |
| tajska | 18 | 0.9% |
| węgierska | 14 | 0.7% |
| rosyjska | 14 | 0.7% |
| północnoafrykańska | 14 | 0.7% |
| koreańska | 12 | 0.6% |
| bałkańska | 12 | 0.6% |
| wietnamska | 10 | 0.5% |
| południowoamerykańska | 9 | 0.4% |
| czeska | 5 | 0.2% |
| ukraińska | 5 | 0.2% |
| portugalska | 4 | 0.2% |
| żydowska | 3 | 0.1% |
| karaibska | 3 | 0.1% |
| indonezyjska | 2 | 0.1% |
| austriacka | 2 | 0.1% |
| litewska | 2 | 0.1% |
| gruzińska | 2 | 0.1% |

## Dieta (szacunek z tytułów)

Oznaczenie nadane przy pisaniu tytułu (`m`/`v`/`w` w `.cache/dishes-raw/`), nie wyliczone ze składników. Prawdziwą dietę wylicza krok 3 ze składników przepisu; tytuły typu „Pierogi ruskie” mogą w przepisie dostać np. skwarki.

|  | dania | udział | cel |
| --- | --- | --- | --- |
| wegetariańskie (z wegańskimi) | 957 | 47.0% | ok. 30% |
| w tym wegańskie | 300 | 14.7% | ok. 10% |
| z mięsem lub rybą | 1078 | 53.0% |  |

## Grupy kotwic

| grupa | kotwice | dania |
| --- | --- | --- |
| mięso | 15 | 175 |
| ryby | 14 | 159 |
| wędliny i przetwory | 15 | 195 |
| warzywa | 49 | 683 |
| nabiał | 24 | 388 |
| zboża | 15 | 191 |
| strączkowe | 8 | 98 |
| jaja | 1 | 29 |
| makarony | 10 | 117 |

## Kotwice z najmniejszą liczbą dań

| kotwica | nazwa | posiłki w siatce | dania |
| --- | --- | --- | --- |
| `en:beef-livers` | wątróbka wołowa | obiad | 6 |
| `en:chards` | botwina | obiad | 6 |
| `en:dried-peas` | groch | obiad | 6 |
| `en:geese` | gęś | obiad | 6 |
| `en:gizzards` | żołądki drobiowe | obiad | 6 |
| `en:groats` | kasza | obiad | 6 |
| `en:pike-perch` | sandacz | obiad | 6 |
| `en:rices-for-risotto` | ryż do risotto | obiad | 6 |
| `en:tilapia` | tilapia | obiad | 6 |
| `en:tomato-purees` | passata | obiad | 6 |
| `en:artichokes` | karczoch | obiad | 7 |
| `en:canned-sardines` | sardynka | kolacja | 7 |
| `en:canned-tomatoes` | pomidory z puszki | obiad | 7 |
| `en:corn-salad` | roszponka | kolacja | 7 |
| `en:endives` | cykoria | kolacja | 7 |
| `en:fennel-bulbs` | fenkuł | obiad | 7 |
| `en:gilthead-seabream` | dorada | obiad | 7 |
| `en:mussels` | małż | obiad | 7 |
| `en:rabbit-meat` | królik | obiad | 7 |
| `en:surimi` | surimi | kolacja | 7 |

## Komórki poniżej 6 dań

| kotwica | posiłek | dania |
| --- | --- | --- |
| seler (`en:celeriac`) | kolacja | 5 |

## Pominięte kotwice

| kotwica | nazwa | powód |
| --- | --- | --- |
| `en:canned-peas` | groszek konserwowy | składnik pomocniczy sałatek; dania niesie groszek zielony |
| `en:tomato-pastes` | koncentrat pomidorowy | składnik pomocniczy sosów |
| `en:mixtures-of-vegetables-for-broth` | włoszczyzna | baza zup; zupy mają kotwicę w mięsie lub warzywie głównym |
| `en:sprouts` | kiełki | dodatek do kanapek i sałatek |
| `en:frozen-potato-fries` | frytki | półprodukt; dania niesie ziemniak |
| `en:mixed-vegetables` | mieszanka warzyw | mrożonka pomocnicza; dania niosą konkretne warzywa |
| `en:garden-cress` | rzeżucha | dodatek do jajek i kanapek; dania niesie jajko |
| `en:bran` | otręby | dodatek do pieczywa i musli, nie niesie dania |
| `en:rye-flours` | mąka żytnia | mąka do pieczenia i zakwasu; żurek ma kotwicę w kiełbasie |
| `en:rice-flours` | mąka ryżowa | mąka pomocnicza (zagęszczanie, panierka) |
