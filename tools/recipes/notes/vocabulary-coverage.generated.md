# Pokrycie słownika — 36 produktów z dodatku 17.1

Wygenerowane przez `npm run vocab:coverage` (2026-12-25), słownik: 338 pozycji. Bez sieci: tagi to wyłącznie te z tabeli 17.1 (najbardziej szczegółowe), uzupełnione o przodków z `categories.json` — tak jak `categories_tags` z API. Tagi spoza taksonomii nie mają przodków; liczą się tylko przez `freeTags` pozycji (np. `ko:고추장` → gochujang).

Kaskada: uproszczona wersja 15.2 + 15.5 z `src/vocab-match.ts` — najbardziej szczegółowa pozycja z tagów, `excludeTags`, węzły niejednoznaczne z `data/ambiguous-nodes.json`, dopasowanie nazwy po `formsPl` (najdłuższa fraza, `excludeWords`, pierwszy rzeczownik wygrywa). Bez trygramów i bez form obcojęzycznych (`formsOther`).

## Wynik

Składników w próbce: 34 (36 minus Coca-Cola i sos tysiąca wysp, które nie powinny trafić w słownik).

| Wskaźnik | Same tagi | Tagi + nazwa |
| --- | --- | --- |
| Trafia w poprawną pozycję | 26/34 (76%) | 34/34 (100%) |
| — w tym tylko pozycja ogólna, choć jest szczegółowa | 2 | 0 |
| Pytanie do użytkownika (węzeł niejednoznaczny) | 0 | 0 |
| Brak rozpoznania | 6 | 0 |
| **Pomyłka** (zła pozycja) | 2 | 0 |
| Nie-składnik poprawnie odrzucony | 2/2 | 2/2 |

## Produkt po produkcie

| Nazwa | Tagi (17.1) | Same tagi | Ocena | Tagi + nazwa | Ocena | Dlaczego |
| --- | --- | --- | --- | --- | --- | --- |
| Dried tomatoes | `en:dried-tomatoes` | pomidory suszone | trafienie | pomidory suszone | trafienie | tag en:dried-tomatoes |
| Ryż Do Sushi | `pl:ryż-do-sushi` | — | brak | ryż do sushi | trafienie | no tags; name "ryż do sushi" (less certain) |
| Pasta Di Gragnato Pgi Fusilli Corti Bucati | — | — | brak | fusilli | trafienie | no tags; name "fusilli corti bucati" (less certain) |
| Makaron chow mein | — | — | brak | makaron chiński | trafienie | no tags; name "makaron chow mein" (less certain) |
| makaron Penne | `en:pastas` | makaron (ogólna) | ogólna | penne | trafienie | tags end on ambiguous node; name → en:penne |
| Nasiona Chia | `en:chia` | nasiona chia | trafienie | nasiona chia | trafienie | tag en:chia |
| Makaron Spaghetti | `en:spaghetti` | spaghetti | trafienie | spaghetti | trafienie | tag en:spaghetti |
| 5-jajeczna Krajanka | `en:egg-noodles` | makaron jajeczny | trafienie | makaron jajeczny | trafienie | tag en:egg-pastas |
| Flocons d'avoine complète | `en:rolled-oats` | płatki owsiane | trafienie | płatki owsiane | trafienie | tag en:rolled-oats |
| Cukier Biały | `en:granulated-sugars` | cukier | trafienie | cukier | trafienie | tag en:sugars |
| Mąka pszenna tortowa | `en:wheat-flours` | mąka pszenna | trafienie | mąka pszenna | trafienie | tag en:wheat-flours |
| Otręby owsiane | `en:bran` | otręby | trafienie | otręby | trafienie | tag en:bran |
| Pasta di Gragnano P.G.I. Rigatoni | `en:dry-pastas` | makaron | trafienie | makaron | trafienie | tag en:pastas |
| Sos tysiąca wysp | `en:thousand-island-dressings` | — | poprawnie brak | — | poprawnie brak | tags outside vocabulary; no form matched |
| Ketchup premium sycylijski KETO do pizzy | `en:tomato-ketchup`, `en:tomato-sauces` | ketchup | trafienie | ketchup | trafienie | tag en:ketchup |
| Koncentrat Pomidorowy | `en:tomato-purees`, `en:Dagligvarer` | passata | pomyłka | koncentrat pomidorowy | trafienie | tags gave en:tomato-purees but name vetoes it; name → en:tomato-pastes |
| Mleko 1,5% bez laktozy | `en:lactose-free-milk`, `en:uht-milks` | mleko | trafienie | mleko | trafienie | tag en:milks |
| Coca Cola Zero | `en:diet-cola-soft-drink` | — | poprawnie brak | — | poprawnie brak | tags outside vocabulary; no form matched |
| Sriracha | `en:hot-sauces` | sos ostry (ogólna) | ogólna | sriracha | trafienie | tags end on ambiguous node; name → en:sriracha-sauces |
| Jogurt Śmietankowy bez laktozy | `en:lactose-free-yogurts` | jogurt naturalny | trafienie | jogurt naturalny | trafienie | tag en:lactose-free-yogurts |
| Majonez lekki | `en:light-mayonnaises` | majonez | trafienie | majonez | trafienie | tag en:mayonnaises |
| Masło extra 82% tłuszczu | `en:butters` | masło | trafienie | masło | trafienie | tag en:butters |
| Musztarda Sarepska | `en:mustards` | musztarda | trafienie | musztarda | trafienie | tag en:mustards |
| Ser sałatkowo-kanapkowy półtłusty | `en:cheeses` | ser (ogólna) | trafienie | ser | trafienie | tags end on ambiguous node; name → en:cheeses |
| Pomodori Secchi Sottolio | `en:dried-tomatoes-in-oil` | pomidory suszone | trafienie | pomidory suszone | trafienie | tag en:dried-tomatoes |
| Rinder Bulion | `en:beef-broth` | bulion | trafienie | bulion | trafienie | tag en:broths |
| Concentrado de tomate | `en:tomato-pastes`, `en:Groceries` | koncentrat pomidorowy | trafienie | koncentrat pomidorowy | trafienie | tag en:tomato-pastes |
| Salami cheese | `en:cheeses` | ser (ogólna) | trafienie | ser (ogólna) | trafienie | tag en:cheeses (ambiguous node, general entry) |
| Jaja moja kurka | `en:chicken-eggs` | jajko | trafienie | jajko | trafienie | tag en:eggs |
| Prosciutto Cotto | `en:pork` | wieprzowina (ogólna) | pomyłka | szynka | trafienie | tags gave en:pork but name vetoes it; name → en:hams |
| Twój Smak Serek śmietankowy | `en:cream-cheeses` | serek kremowy (ogólna) | trafienie | serek kremowy | trafienie | tags end on ambiguous node; name → en:cream-cheeses |
| Gochujang | `en:hot-sauces`, `ko:고추장` | gochujang | trafienie | gochujang | trafienie | free tag 고추장 |
| Warzywa na patelnię po grecku | `en:frozen-vegetables` | — | brak | mieszanka warzyw | trafienie | tags silent; name "warzywa na patelnię po grecku" (less certain) |
| Super long fries | `en:frozen-potato-fries` | frytki | trafienie | frytki | trafienie | tag en:frozen-potato-fries |
| Wiśnie Bez Pestek | — | — | brak | wiśnia | trafienie | no tags; name "wiśnie bez pestek" (less certain) |
| Fasola szparagowa cięta Mroźna Kraina | `en:frozen-vegetables`, `pl:Mrozonki warzywa` | — | brak | fasolka szparagowa | trafienie | tags silent; name "fasola szparagowa" (less certain) |

## Mięso i ryby — próby z opisów 17.2

21 przypadków odtworzonych z obserwacji w tabeli 17.2 (nazwa i tagi takie, jak opisano; to nie są prawdziwe skany). „Poprawnie brak” = przetwór, który pozycja surowa powinna odrzucić.

| Wskaźnik | Same tagi | Tagi + nazwa |
| --- | --- | --- |
| trafienie | 6 | 16 |
| ogólna | 0 | 0 |
| poprawnie brak | 3 | 4 |
| pytanie | 1 | 0 |
| brak | 6 | 1 |
| pomyłka | 5 | 0 |

| Nazwa | Tagi | Same tagi | Ocena | Tagi + nazwa | Ocena | Dlaczego |
| --- | --- | --- | --- | --- | --- | --- |
| Filet z piersi kurczaka | `en:chickens` | kurczak (ogólna) | trafienie | kurczak | trafienie | tags end on ambiguous node; name → en:chickens |
| Filet Kurczaka Kawalki | — | — | brak | kurczak | trafienie | no tags; name "kurczaka" (less certain) |
| Polędwica z kurczaka w plastrach | `en:chickens`, `en:prepared-meats` | — | poprawnie brak | — | poprawnie brak | ambiguous node en:chickens, all entries excluded by excludeTags; all name hits vetoed by excludeWords |
| Kurczak w sosie słodko-kwaśnym z ryżem | `en:chickens`, `en:meals` | — | poprawnie brak | — | poprawnie brak | tags outside vocabulary; name → en:rices conflicts with tags — ask |
| Mięso mielone wieprzowo-wołowe | `en:pork`, `en:beef` | ? wieprzowina / wołowina | pytanie | mięso mielone | trafienie | tags end on ambiguous node; name → en:ground-meats |
| Mięso mielone z kurczaka | `en:chickens` | kurczak (ogólna) | pomyłka | mięso mielone | trafienie | tags end on ambiguous node; name → en:ground-meats |
| Mięso mielone z indyka | `en:minced-turkey-ham` | — | brak | — | brak | excluded by excludeTags (indyk); name "mięso mielone z indyka" |
| Mięso Mielone Wołoww | — | — | brak | mięso mielone | trafienie | no tags; name "mięso mielone" (less certain) |
| Schab wędzony | `en:hams`, `en:prepared-meats` | szynka | trafienie | szynka | trafienie | tag en:hams |
| Schab wędzony na wiśniowo | `en:pork-loin` | wieprzowina | pomyłka | szynka | trafienie | tags gave en:pork but name vetoes it; name → en:hams |
| Schab bez kości | `en:pork-loin` | wieprzowina | trafienie | wieprzowina | trafienie | tag en:pork |
| Karkówka wieprzowa | — | — | brak | wieprzowina | trafienie | no tags; name "karkówka" (less certain) |
| Łosoś wędzony plastry | `en:smoked-salmons` | łosoś wędzony | trafienie | łosoś wędzony | trafienie | tag en:smoked-salmons |
| Łosoś marynowany | `en:salmons` | łosoś (ogólna) | pomyłka | — | poprawnie brak | tags gave en:salmons but name vetoes it — ask |
| Łosoś w puszce | `en:canned-salmons` | — | poprawnie brak | — | poprawnie brak | excluded by excludeTags (ryba, łosoś); all name hits vetoed by excludeWords |
| Filet z łososia ze skórą | `en:salmons` | łosoś (ogólna) | trafienie | łosoś | trafienie | tags end on ambiguous node; name → en:salmons |
| Dorsz filet | — | — | brak | dorsz | trafienie | no tags; name "dorsz" (less certain) |
| Parówki z piersi kurczaka | `en:chickens`, `en:sausages`, `en:prepared-meats` | kiełbasa (ogólna) | pomyłka | parówka | trafienie | tags gave en:sausages but name vetoes it; name → en:frankfurter-sausages |
| Kiełbasa z indyka | `en:sausages`, `en:prepared-meats` | kiełbasa (ogólna) | trafienie | kiełbasa | trafienie | tags end on ambiguous node; name → en:sausages |
| Kiełbasa śląska | — | — | brak | kiełbasa | trafienie | no tags; name "kiełbasa" (less certain) |
| Prosciutto Cotto | `en:pork` | wieprzowina (ogólna) | pomyłka | szynka | trafienie | tags gave en:pork but name vetoes it; name → en:hams |
