# Eksperyment e250: czy skład odróżnia surowe mięso i ryby od przetworów lepiej niż tagi kategorii

Data: 2026-12-09. Dotyczy sekcji 15.8 poradnika `recipe_module/recipe-dataset.md`, kontynuacja 17.2.

## Odpowiedź w skrócie

**Nie lepiej, ale z pożytkiem.** Skład osobno łapie przetwory tak samo dobrze jak tagi tam, gdzie jest, czyli 76% w obu przypadkach. Na całej próbce wypada jednak gorzej (48% wobec 59%), bo skład ma mniej produktów niż kategorie. Jego zaleta: **zero fałszywych alarmów**. Dołożony do tagów i nazwy podnosi czułość z 85% do 94% i nie dodaje żadnego fałszywego alarmu. Po dwóch poprawkach reguły nazwy kombinacja łapie 95% przetworów i każdy przetwór, który ma skład.

## Jak zrobione

- Skrypt: `tools/recipes/src/experiments/e250-check.ts` (`fetch`, `dump`, `analyze`). Uruchamiany przez `node` (Node ≥ 22.18, TS bez kompilacji). Na razie bez zależności, bo pakiet `tools/recipes` buduje inna gałąź.
- Źródło: `cgi/search.pl`, produkty z Polski, do 8 wyników na zapytanie, User-Agent jak w `OpenFoodFactsClient.ts`. Surowe odpowiedzi leżą w `tools/recipes/.cache/experiments/e250/`.
- Zapytania: 18 z polecenia. „udka” dało 0 wyników, więc dodałem „udko z kurczaka” (1 wynik). Razem 125 unikalnych produktów. 7 z nich to nie mięso ani ryba (zupki instant, przyprawy, wegańskie plastry, prawdopodobnie karma dla kota) i nie wchodzą do porównania. **Zostaje 118: 25 surowych, 86 przetworzonych, 7 niejasnych.**
- Etykiety: `tools/recipes/data/experiments/meat-labels.jsonl`. Oceniałem z nazwy i składu, każda etykieta ma notatkę. „Niejasne” nie liczą się do trafień ani pomyłek.
- Kryterium: „przetworzony” to wszystko, co nie powinno trafić do pozycji słownika „surowy kurczak / wieprzowina / łosoś…”: wędliny, wędzone, pieczone, konserwy, dania gotowe, tatar z azotynem.

### Problemy z API, przydatne przy dalszej pracy

1. **`fields` z przecinkami zakodowanymi jako `%2C`** (tak robi `URLSearchParams`): `search.pl` ignoruje wtedy listę pól i zwraca 503 na dużych rekordach. Przecinki trzeba zostawić dosłownie.
2. **Pole `ingredients`** (zagnieżdżona lista składników) w `fields` też daje 503. Dlatego z niego zrezygnowałem.
3. `search.pl` odpowiadał 503 seriami nawet przy ~8 zapytaniach na minutę. Ten sam URL raz dawał 503, a raz 200. Skrypt trzyma 12 s odstępu i ponawia do 6 razy.

### Jak liczona jest reguła d

`ingredients_tags` zawiera każdy składnik razem z przodkami w taksonomii (`en:chicken-breast-fillet`, `en:chicken-fillet`, `en:chicken-meat`, `en:poultry`). `ingredients_n` liczy też podskładniki. Oba zawyżają liczbę. Skrypt pobiera taksonomię `ingredients.json` (raz, do `.cache/`) i zostawia tylko liście, czyli tagi, które nie są przodkiem innego tagu z listy. Następnie odrzuca liście należące do `en:meat`/`en:fish`/`en:seafood`/`en:poultry` i do `en:salt` oraz klasy funkcyjne (`en:preservative` itp.). Metoda działa niezależnie od języka etykiety. Ograniczenie: OFF wpisuje do `ingredients_tags` także śladowe alergeny („może zawierać seler, gorczycę”) i śmieci z parsera, co czasem podbija licznik (patrz uwagi).

## Wyniki

118 produktów: 60 ma skład, 77 ma jakąkolwiek kategorię, **40 nie ma ani jednego, ani drugiego**. Bez składu jest 22 z 25 surowych i 32 z 86 przetworzonych.

| Reguła (przetworzony, gdy…) | Trafienia | Fałszywe alarmy | Przeoczenia | Precyzja | Czułość | Czułość, gdy jest skład | Przeoczenia bez składu | Niejasne oznaczone (z 7) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| a) tagi | 51 | 1 | 35 | 98% | 59% | 76% | 22 | 3 |
| b) słowa w nazwie | 61 | 1 | 25 | 98% | 71% | 65% | 6 | 2 |
| c) dodatki E250/251/252/450/451/452 | 27 | 0 | 59 | 100% | 31% | 50% | 32 | 0 |
| d) > 2 składniki poza mięsem/rybą i solą | 41 | 0 | 45 | 100% | 48% | 76% | 32 | 3 |
| c lub d (sam skład) | 41 | 0 | 45 | 100% | 48% | 76% | 32 | 3 |
| a+b | 73 | 2 | 13 | 97% | 85% | 83% | 4 | 4 |
| a+b+c | 76 | 2 | 10 | 97% | 88% | 89% | 4 | 4 |
| a+b+c+d | 81 | 2 | 5 | 98% | 94% | 98% | 4 | 5 |
| b′) nazwa poprawiona (bez polskich znaków; „polędwica” nie przy rybie) | 62 | 0 | 24 | 100% | 72% | 67% | 6 | 2 |
| **a+b′+c+d** | **82** | **1** | **4** | **99%** | **95%** | **100%** | 4 | 5 |

Kombinacje to alternatywa (wystarczy jedna reguła). Liczby są z próbki 118 produktów, więc 1 produkt to ok. 1 punkt procentowy wśród przetworów.

### Próg reguły d

Liczone dla 54 przetworów i 3 surowych, które mają skład.

| Przetworzony, gdy składników poza mięsem i solą > k | Trafienia | Przeoczenia | Fałszywe alarmy |
| --- | --- | --- | --- |
| k = 0 | 52 | 2 | 0 z 3 |
| k = 1 | 44 | 10 | 0 z 3 |
| k = 2 | 41 | 13 | 0 z 3 |
| k = 3 | 40 | 14 | 0 z 3 |
| k = 5 | 35 | 19 | 0 z 3 |

Niższy próg łapie więcej przetworów, ale tutaj nic to nie daje: wszystkie przetwory, które ma k = 0, a nie ma k = 2 (konserwy tuńczyka, wędzone ryby, „Wędzony schab 100%”, „Parowki z fileta z indyka”), łapią już tagi albo poprawiona nazwa b′. Fałszywych alarmów na surowym mięsie nie da się ocenić, bo w próbce są tylko **3 surowe produkty ze składem**.

### Co z tego wynika

1. **Hipoteza z 15.8 o surowym mięsie się potwierdza, ale nie przydaje się w praktyce.** Surowe mięso i ryby rzeczywiście nie mają składu (22 z 25) albo mają sam mięsny składnik (3 z 3). Brak składu nie oznacza jednak surowego produktu: tak samo wygląda 32 z 86 przetworów.
2. **Skład widzi przemysłowe peklowanie, nie widzi procesu.** E250 i fosforany znajdują wędliny i parówki. Nie znajdują wędzenia tradycyjnego („Łosoś atlantycki, sól”), konserw („tuńczyk, woda, sól”) ani pieczenia, bo te procesy nie zostawiają śladu w liście składników. Te przypadki łapią tagi (`en:smoked-fishes`, `en:canned-foods`) i nazwa.
3. **Reguła c nie wnosi nic ponad d.** Każdy produkt z E250 lub fosforanami miał też więcej niż 2 inne składniki. Mimo to warto ją zostawić: to jeden tag, odporny na błędy parsera składników.
4. **Wkład składu w kombinację:** +8 trafień ponad a+b, bez fałszywych alarmów. Doszły: „Boczek” (bez słowa w nazwie, tylko `en:pork`), „Indyk maślany” (tylko `pl:Wędlina`), „Indyk w Galarecie” (bez kategorii), „Piratki Filet z Kurczaka”, danie „Filet z kurczaka” z puree, „Gulasz wołowy” i dwie sałatki z tuńczykiem.
5. **Oba fałszywe alarmy pochodzą z tagów i nazwy, nie ze składu.** „Mięso mielone z indyka” ma błędne `en:prepared-meats` + `en:minced-turkey-ham`. „Dorsz Atlantycki polędwica” dostaje alarm od słowa „polędwica” (przy rybie to kawałek, nie wędlina), a dodatkowo ma błędną kategorię `en:herring`.
6. **Nazwa z jednym słowem przetworzenia oszukuje.** „Filet z piersi kurczaka” (20902438) ma skład wędliny dojrzewającej (glukoza, ekstrakt drożdżowy, kultury starterowe). Złapały go tagi i skład, nazwa nie. Odwrotnie „Mięso mielone z indyka”: tagi mówią wędlina, nazwa i brak składu mówią surowe.

## Rekomendacja do 15.8

Proponowana treść reguły. 2026-12-10 wpisana do 15.8 z jedną zmianą: same fosforany (bez innych sygnałów) są słabym sygnałem — pytanie bez domyślnej odpowiedzi, bo bywają w surowym drobiu nastrzykiwanym solanką.

> Dla grup mięso i ryby pozycja „surowy” odpada, jeśli zachodzi **którekolwiek** z:
> 1. kategoria to jedna z `en:prepared-meats`, `en:meat-preparations`, `en:sausages`, `en:hams`, `en:smoked-fishes`, `en:canned-foods`;
> 2. nazwa (małe litery, bez polskich znaków) zawiera `wedzon`, `parow`, `kielbas`, `szynk`, `pieczon`, `gotowan`, `w sosie`, `marynowan`, `pasztet` albo `poledwic` (to ostatnie tylko wtedy, gdy w nazwie nie ma ryby);
> 3. `additives_tags` zawiera `en:e250`, `en:e251`, `en:e252`, `en:e450`, `en:e451` lub `en:e452`;
> 4. `ingredients_tags` po zostawieniu liści taksonomii ma więcej niż 2 składniki poza mięsem/rybą i solą.
>
> Brak składu i brak kategorii **nie** oznacza produktu surowego. Taki produkt (ok. ⅓ mięsa i ryb w OFF) i każdy, który przeszedł zaporę, idzie do jednorazowego potwierdzenia przy pierwszym skanie EAN-u, jak w decyzji z sekcji 3.

Do aplikacji:

- `fields` w skanie: dodać `ingredients_tags,additives_tags`. Pola `ingredients` nie dodawać, przynajmniej w wyszukiwarce, bo daje 503. API produktu nie było testowane.
- Reguła 4 wymaga wiedzy, które tagi są przodkami. W aplikacji wystarczy mała wyliczona w potoku lista: tagi mięsa i ryb oraz tagi pośrednie do pominięcia. Pełna taksonomia (3,8 MB) nie jest potrzebna.
- Próg „> 2” zostawić. Na tej próbce niższy próg nic nie zyskuje, a jego koszt na surowym mięsie jest niezmierzony. Do sprawdzenia, gdy będzie więcej surowych produktów ze składem.

## Przypadki, na których zawodzą wszystkie reguły

Przetwory, których nie łapie żadna reguła ani kombinacja:

| EAN | Nazwa | Skład | Kategorie | Dlaczego |
| --- | --- | --- | --- | --- |
| 5903890433437 | High protein grillowany filet z kurczaka z warzywami | brak | brak | „grillowany” nie ma na liście słów |
| 5906190374868 | Schab z beskidzkiej wędzarni | brak | brak | „wędzarni” ≠ „wędzon” |
| 5900488341297 | Indyk w Galarecie | brak | brak | „w galarecie” nie ma na liście |
| 5906190725264 | Tuńczyk Jednolity w Oleju Słonecznikowym | brak | brak | konserwa bez tagu i bez słowa |

Wszystkie cztery nie mają ani składu, ani kategorii. Ratuje je tylko nazwa, a dopisanie słów `grill`, `wedzarn`, `galaret`, `w oleju`, `w oliwie`, `konserw` złapałoby wszystkie. **Nie wpisałem tych słów do rekomendacji**, bo zostały dobrane na tej samej próbce. Warto je sprawdzić na zestawie testowym z 15.7.

Do tego dochodzi przypadek naprawiony dopiero przez b′: „Parowki Z Fileta Z Indyka” (5908230529290). W nazwie brak polskich znaków, a skład ma tylko tłuszcz i skrobię poza mięsem i solą.

Fałszywe alarmy rekomendowanej kombinacji:

| EAN | Nazwa | Reguła | Dlaczego |
| --- | --- | --- | --- |
| 20375775 | Mięso mielone z indyka | a | błędne kategorie w OFF (`en:prepared-meats`, `en:minced-turkey-ham`) |

Dorsz z „polędwicą” w nazwie (2987197002902) przestaje być fałszywym alarmem po poprawce b′.

Produkty niejasne, które kombinacja oznacza jako przetworzone: „Schab marynowany”, „Tatar z udźca wołowego premium”, „INDYK ze śliwką”, „Indyk w sosie maślano-koperkowym” i „Łosoś atlantycki” (4056489619499, tagi `en:smoked-salmons`). To mięso surowe przyprawione albo w sosie do pieczenia. Czy ma pasować do pozycji „surowy indyk”, to decyzja dla słownika, nie dla tej reguły.

## Zastrzeżenia

- **Próbka przechyla się w stronę przetworów** (86 do 25): wyszukiwarka OFF zwraca głównie wędliny. **Tylko 3 surowe produkty mają skład**, więc zerowa liczba fałszywych alarmów reguł c i d na surowym mięsie nie jest zmierzona, tylko niezaprzeczona. Najważniejszy następny krok: zeskanować 20–30 surowych produktów (mięso z ladą, mięso z dodatkiem wody, mielone przyprawione) i sprawdzić regułę d.
- Etykiety pochodzą od jednej osoby (mnie). Część surowych (np. „Filet Z Piersi Kurczaka” 4056489811374) oceniłem wyłącznie z nazwy, a przypadek 20902438 pokazuje, że ta sama nazwa może oznaczać wędlinę.
- Śladowe alergeny i śmieci parsera w `ingredients_tags` podbijają licznik d. Na tej próbce nie zmieniło to żadnego wyniku: produkty, których to dotyczyło, były przetworami z wieloma składnikami.
- Wyniki wyszukiwarki to nie skany, więc proporcje (np. ⅓ bez składu i kategorii) są orientacyjne, jak w 17.2.

## Odtworzenie

```bash
node tools/recipes/src/experiments/e250-check.ts fetch    # ok. 4–5 min, korzysta z .cache/
node tools/recipes/src/experiments/e250-check.ts analyze  # tabele i listy przypadków
```
