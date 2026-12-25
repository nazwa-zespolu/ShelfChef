# Schemat bazy danych


```mermaid
erDiagram
    PRODUCT_DEFINITIONS {
        TEXT ean PK
        TEXT name
        TEXT brand
        TEXT image_url
        TEXT category
        TEXT normalized_name
        INTEGER is_vegetarian
        INTEGER is_vegan
        INTEGER is_gluten_free
        INTEGER is_lactose_free
        TEXT categories_tags
        TEXT vocabulary_ids
        TEXT vocabulary_source
    }

    INVENTORY {
        TEXT id PK
        TEXT catalog_product_id FK
        TEXT product_ean FK
        TEXT custom_name
        TEXT expiry_date
        TEXT opened_at
        INTEGER is_opened
        TEXT created_at
        INTEGER is_vegetarian
        INTEGER is_vegan
        INTEGER is_gluten_free
        INTEGER is_lactose_free
    }

    APP_SETTINGS {
        TEXT key PK
        TEXT value
    }

    PRODUCT_CATALOG {
        TEXT id PK
        TEXT name
        TEXT normalized_name
        TEXT kind
        TEXT product_ean FK
        TEXT brand
        TEXT category
        TEXT image_url
        TEXT parent_catalog_product_id FK
        TEXT created_at
        TEXT updated_at
    }

    SHOPPING_LISTS {
        TEXT id PK
        TEXT name
        TEXT type
        TEXT icon_key
        TEXT icon_color_key
        INTEGER is_locked
        INTEGER sort_order
        TEXT locked_at
        TEXT created_at
        TEXT updated_at
    }

    SHOPPING_LIST_ITEMS {
        TEXT id PK
        TEXT list_id FK
        TEXT catalog_product_id FK
        TEXT label
        TEXT icon_key
        TEXT icon_color_key
        INTEGER quantity
        INTEGER sort_order
        TEXT status
        TEXT source
        TEXT stored_at
        TEXT created_at
        TEXT updated_at
    }

    SHOPPING_LIST_ITEM_CATALOG_PRODUCTS {
        TEXT item_id PK,FK
        TEXT catalog_product_id PK,FK
        TEXT created_at
    }

    PRODUCT_DEFINITIONS ||--o{ INVENTORY : "defines scanned product"
    PRODUCT_DEFINITIONS ||--o| PRODUCT_CATALOG : "backs specific catalog product"
    PRODUCT_CATALOG ||--o{ INVENTORY : "identifies inventory product"

    PRODUCT_CATALOG ||--o{ SHOPPING_LIST_ITEMS : "used by"
    PRODUCT_CATALOG ||--o{ PRODUCT_CATALOG : "generic parent of specific"
    PRODUCT_CATALOG ||--o{ SHOPPING_LIST_ITEM_CATALOG_PRODUCTS : "linked to item"

    SHOPPING_LISTS ||--o{ SHOPPING_LIST_ITEMS : "contains"
    SHOPPING_LIST_ITEMS ||--o{ SHOPPING_LIST_ITEM_CATALOG_PRODUCTS : "accepts alternatives"
```

## Najwazniejsze relacje

- Schemat powstaje przez wersjonowane migracje (zob. [Migracje](#migracje)), bez danych demonstracyjnych. Zwykły restart i aktualizacja aplikacji zachowują dane.
- Wspólna funkcja `normalizeProductName` w `domain/productNames.ts` wykonuje `trim().toLowerCase()` w JS, również dla polskich liter. Inicjalizacja uzupełnia tylko brakujące wpisy katalogu z definicji EAN i wylicza ich `normalized_name` tą samą funkcją, bez nadpisywania istniejących wpisów. Dopasowania etykiet tekstowych przy scalaniu sugestii i niepowiązanych nazw przy zliczaniu zapasów również korzystają z JS, zamiast SQL-owego `lower()`.
- `inventory.created_at` jest wymagane i zapisywane zarówno przy dodawaniu produktu, jak i finalizacji zakupów. Jedna sztuka odpowiada jednemu rekordowi.
- Dodawanie wielu sztuk po skanowaniu i w formularzu ręcznym korzysta z `ProductRepository.addToInventoryBatch`. Powiązanie katalogowe jest ustalane raz, a wszystkie sztuki są zapisywane w jednej synchronicznej transakcji. Błąd wycofuje cały zestaw, więc ponowienie nie powiela częściowo zapisanych sztuk. Pojedynczy zapis `addToInventory` korzysta z tej samej operacji. Definicja produktu i jej zdjęcie są zatwierdzane wcześniej i pozostają w katalogu również po błędzie dodawania egzemplarzy.
- `inventory.catalog_product_id` wskazuje stabilne `product_catalog.id` dla produktów z EAN i bez EAN. Powiązanie jest zapisywane przy dodawaniu egzemplarza; późniejszy odczyt nie dopasowuje go po nazwie.
- Dla produktów bez EAN wspólna nazwa i metadane pochodzą z katalogu. `inventory.custom_name` pozostaje nazwą pozycji tekstowej lub kopią nazwy z momentu dodania, bez roli identyfikatora produktu.
- Edycja egzemplarza przekazuje `expiryDate` oraz opcjonalne `opening` ze stanem i datą otwarcia. Pominięcie `opening` aktualizuje wyłącznie termin i zachowuje oba pola otwarcia, także przy brakującej lub niepoprawnej dacie. Formularz rozdziela stan od daty: otwarty egzemplarz bez poprawnej daty pokazuje „Brak daty otwarcia” i pozwala ją świadomie ustawić. Otwieranie ustawia bieżący timestamp, zamykanie go usuwa. Nie wykonujemy automatycznej naprawy danych przy otwarciu formularza ani zapisie samego terminu; widok spiżarni stosuje tę samą regułę co SQLite.
- Finalizacja zakupów zapisuje identyfikator produktu wybranego bezpośrednio albo przez jednoznaczne powiązanie. Przy wielu alternatywach zachowuje dotychczasowy wybór jednego produktu z EAN, jeżeli taki jest jedyny; pozostałe niejednoznaczne pozycje pozostają tekstowe, z pustym `catalog_product_id`.
- Dla pozycji tekstowej bez powiązań finalizacja dopasowuje produkt `generic` po nazwie znormalizowanej w JS (`trim().toLowerCase()`). Jeśli go nie ma, tworzy wpis katalogowy. Każdy dodany egzemplarz otrzymuje jego stabilne ID; sama zgodność nazwy z produktem z EAN nie przypisuje kodu. Istniejące metadane produktu i własna etykieta pozycji zakupowej pozostają zachowane. Tworzenie katalogu, zapis wszystkich sztuk i zmiana statusów zakupów są częścią jednej transakcji — błąd wycofuje całość.
- Pozycje zakupowe wskazujące produkt katalogowy pokazują jego aktualną nazwę. Zmiana nazwy katalogowej aktualizuje również `shopping_list_items.label` i `updated_at` wszystkich bezpośrednio powiązanych pozycji, niezależnie od listy i statusu, w tej samej transakcji co produkt. Własne etykiety pozycji tekstowych pozostają niezależne od nazw ich alternatyw. Samo uzupełnienie marki, kategorii lub zdjęcia nie aktualizuje pozycji zakupowych.
- Odczyt pozycji do wyświetlenia wybiera jawne kolumny oraz oddzielne `catalog_name`; `mapShoppingItem` zwraca `catalog_name ?? label`. Wewnętrzne wyszukiwanie istniejącej pozycji dla sugestii zwraca tylko potrzebne ID, ilość i status. Przy szukaniu pozycji tekstowej odczytuje również etykietę do porównania po normalizacji w JS; kolejność listy rozstrzyga między kilkoma dopasowaniami.
- `product_definitions.categories_tags` (JSON, domyślnie `[]`), `vocabulary_ids` (JSON, `NULL` do czasu rozpoznania) i `vocabulary_source` (`user` / `ean-table` / `tags` / `name`, `NULL` do czasu rozpoznania) przechowują dane rozpoznania produktu z `recipe_module/recipe-dataset.md` (sekcje 9 i 15). Na razie nic ich nie zapisuje: kolumny czekają na paczkę danych ze zbiorem tagów taksonomii i na kaskadę rozpoznawania.
- Pola dietetyczne i ustawienia modelu zachowują dotychczasowe znaczenie. Początkowe `NULL` w polach dietetycznych oznacza brak klasyfikacji.
- `inventory.product_ean` wskazuje na `product_definitions.ean`, jesli produkt pochodzi ze skanu.
- `product_catalog.product_ean` wskazuje na `product_definitions.ean` dla produktow konkretnych (`specific`).
- Dla produktów bez EAN (`generic`) marka i kategoria są zapisywane w `product_catalog.brand` i `product_catalog.category`. Dla produktów `specific` odczyty katalogowe pobierają te pola z `product_definitions`.
- `ProductRepository.saveGenericCatalogProduct` tworzy produkt `generic` tylko dla nowej znormalizowanej nazwy (po usunięciu skrajnych spacji i zamianie liter na małe). Przy istniejącej nazwie zwraca dotychczasowy produkt bez zmiany nazwy, marki, kategorii, zdjęcia, identyfikatora i znaczników czasu, również gdy przekazano inne metadane. Tworzenie i odczyt wyniku odbywają się w jednej transakcji. `ShoppingListRepository.createGenericCatalogProduct` korzysta z tej samej operacji. Wariant synchroniczny `saveGenericCatalogProductInTransaction` jest wywoływany wewnątrz transakcji finalizacji zakupów; nie otwiera zagnieżdżonej transakcji. Wspólne dane zmienia się przez edycję katalogu.
- Świadoma edycja katalogu korzysta z `ProductRepository.updateCatalogProduct(id, input)` i obejmuje nazwę, markę, kategorię i zdjęcie, wspólne dla wszystkich egzemplarzy produktu. Pusta nazwa jest odrzucana; pustą markę i kategorię zapisujemy jako `NULL`. EAN, flagi dietetyczne, identyfikatory i stan egzemplarzy pozostają zachowane. Zmiany są lokalne i nie są wysyłane do Open Food Facts.
- Pominięcie `input.imageUrl` zachowuje dotychczasowe zdjęcie, przekazanie URI je zastępuje, a `null` usuwa zdjęcie z danych produktu. Dla produktu `specific` edycja aktualizuje definicję i katalog w jednej transakcji, w tym oba pola `image_url`, aby odczyt przez `COALESCE` nie przywracał poprzedniego zdjęcia.
- `ProductRepository.saveDefinition` tworzy definicję i wpis katalogu atomowo tylko dla nowego EAN. Dla istniejącego EAN pozostawia oba rekordy bez zmian. Dodanie kolejnego egzemplarza zapisuje nowy rekord `inventory`; wspólne dane zmienia się przez edycję katalogu.
- Ręczne dodawanie przy pustym EAN wyszukuje dokładną znormalizowaną nazwę wyłącznie wśród produktów `generic`. Dopasowanie wczytuje markę, kategorię i zdjęcie oraz blokuje ich edycję; nazwa pozostaje edytowalna. Zmiana nazwy na niedopasowaną lub wyczyszczenie przywraca wcześniejsze metadane i zdjęcie ręcznego szkicu, zachowując ilość i termin. Niepusty EAN ma pierwszeństwo i wyłącza dopasowanie po nazwie. Nie wybieramy produktów `specific` na podstawie nazwy.
- Oczekujący lub nieudany odczyt nazwy blokuje dodawanie; po błędzie można ponowić sprawdzenie albo zmienić nazwę. Spóźnione wyniki po zmianie nazwy/EAN lub zamknięciu formularza są pomijane. Zapis dopasowanego produktu odczytuje go ponownie po ID i dodaje wyłącznie egzemplarze. Jeżeli produkt powstał dopiero po pustym odczycie, zapis tworzący zwraca istniejący wpis, zachowując jego dane.
- Lokalne sprawdzanie nazwy i EAN nie wyświetla komunikatów ładowania pomiędzy polami. Dopasowany produkt zmienia tytuł formularza z „Dodaj produkt ręcznie” na „Dodaj produkt z katalogu”; nagłówek ma stały obszar na dwa wiersze uwzględniający ustawioną skalę czcionki. Przycisk zatwierdzenia zachowuje napis „Zapisz i dodaj”. Komunikaty błędów odczytu i przyciski ponowienia pozostają dostępne.
- Kolizja znormalizowanych nazw dwóch produktów `generic` daje błąd `duplicate_name`, bez scalania ich rekordów. Pusta nazwa daje `empty_name`, a brak edytowanego produktu lub definicji — `not_found`.
- `product_catalog.image_url` przechowuje zdjęcie katalogowe używane m.in. w spiżarni i listach zakupowych. Zdjęcia wybrane z aparatu lub galerii są kopiowane do prywatnego katalogu `product-photos` aplikacji, a w bazie zapisujemy URI tej kopii.
- Niezatwierdzone kopie zdjęć z edycji katalogu należą do szkicu. Anulowanie edycji usuwa jej kopie; zastąpienie lub wyczyszczenie zdjęcia w szkicu usuwa poprzednią niezatwierdzoną kopię. Sprzątane są też spóźnione i częściowe wyniki kopiowania. W trakcie zapisu plik pozostaje chroniony. Udany zapis zachowuje plik, a błąd zachowuje go do ponowienia, jeśli edytor jest otwarty, lub usuwa po zakończeniu zapisu, jeśli edytor został zamknięty. Sprzątanie zawsze zachowuje pliki nadal wskazywane przez bazę oraz pliki źródłowe.
- Po udanej podmianie lub wyczyszczeniu zdjęcia oraz usunięciu produktu repozytorium przekazuje poprzednie URI z obu tabel do sprzątania. Pliki są usuwane dopiero po zatwierdzeniu transakcji, gdy nie ma już odwołań w `product_catalog` ani `product_definitions`. Usuwamy wyłącznie pliki aplikacji `product-<liczba>-<liczba>.<rozszerzenie>` z prywatnego `product-photos`; źródła, adresy zdalne i inne ścieżki pozostają zachowane. Nie skanujemy plików osieroconych przed wprowadzeniem tej obsługi.
- Szkice i trwające zapisy czasowo chronią swoje kopie. Sprzątanie ponawia sprawdzenie odwołań po asynchronicznym sprawdzeniu pliku, a rozpoczęte usuwanie blokuje zapis nowego odwołania do tego URI. Błąd sprawdzenia lub usunięcia pliku zachowuje go do kolejnej próby sprzątania w tej sesji i nie zmienia udanego wyniku zapisu w bazie.
- Ręczny formularz również używa `ProductPhotoDraft`. Zdjęcie wybrane przed dopasowaniem nazwy pozostaje częścią własnego szkicu, aby można było do niego wrócić po zmianie nazwy. Po dodaniu istniejącego produktu nieużyta kopia jest usuwana przy zamknięciu formularza. W ścieżce z EAN wynik zapisu jest odczytywany z bazy, aby zachować tylko faktycznie wykorzystane zdjęcie. Zdjęcie zapisane w katalogu pozostaje chronione także po błędzie odczytu wyniku lub dodawania egzemplarzy.
- Dotknięcie zdjęcia w edytorze katalogu, szczegółach egzemplarza lub formularzu dodawania otwiera pełnoekranowy podgląd z zachowaniem proporcji. Podgląd korzysta z tej samej warstwy modalnej, pozostawiając formularz i szkic zdjęcia zamontowane. „X” i systemowe Wstecz zamykają najpierw podgląd; nie zapisują danych ani nie usuwają plików. Zmiana produktu lub URI zamyka nieaktualny podgląd.
- W podglądzie gest dwoma palcami powiększa zdjęcie do 4×; powiększone zdjęcie można przesuwać do jego krawędzi. Podwójne stuknięcie przełącza między zbliżeniem 2× w miejscu dotknięcia i całym zdjęciem. Zamknięcie podglądu, zmiana zdjęcia lub rozmiaru obszaru wyświetlania resetuje powiększenie i przesunięcie.
- `product_catalog.parent_catalog_product_id` laczy produkt konkretny z produktem ogolnym (`generic`).
- `shopping_list_items.list_id` wskazuje liste zakupow.
- `shopping_list_items.catalog_product_id` jest opcjonalne, bo zwykle pozycje tekstowe nie musza miec wpisu w katalogu.
- `shopping_list_items.icon_key` i `shopping_list_items.icon_color_key` przechowuja recznie wybrany wyglad ikony pozycji.
- `shopping_list_items.sort_order` zapisuje reczna kolejnosc produktow w konkretnej liscie.
- `shopping_list_items.status` przyjmuje `planned`, `purchased` albo `stored`; `stored` jest uzywane m.in. jako snapshot pozycji auto-listy.
- `shopping_list_item_catalog_products` pozwala podpiac produkty katalogowe jako alternatywy dla pozycji listy, np. tekstowe `mleko` moze liczyc kilka konkretnych produktow z EAN.
- `shopping_lists.icon_key` i `shopping_lists.icon_color_key` przechowuja wybrany wyglad ikony listy.
- `shopping_lists.sort_order` zapisuje reczna kolejnosc list na ekranie list zakupow.
- `app_settings` jest tabela konfiguracyjna i nie ma relacji z pozostalymi tabelami.

## Migracje

- Wersja schematu jest zapisana w `PRAGMA user_version`. Pusta baza ma wersję 0.
- Migracje znajdują się w `src/infrastructure/db/migrations/`, jedna zmiana schematu na plik (`NNN_opis.ts`). Uporządkowana lista `migrations` w `index.ts` musi mieć kolejne wersje od 1; luka lub zła kolejność przerywa uruchamianie.
- Migracja 1 (`001_initial_schema.ts`) to schemat sprzed wprowadzenia migracji, przeniesiony bez zmian. Zachowuje `IF NOT EXISTS`, więc baza utworzona wcześniej (tabele istnieją, `user_version = 0`) zostaje jedynie oznaczona wersją 1.
- Migracja 2 (`002_product_recognition_columns.ts`) dodaje do `product_definitions` kolumny `categories_tags`, `vocabulary_ids` i `vocabulary_source`. Istniejące definicje dostają `categories_tags = '[]'` i puste rozpoznanie.
- `setupDatabase` uruchamia kolejno wszystkie brakujące migracje. Każda migracja i podbicie `user_version` wykonują się w jednej transakcji. Błąd wycofuje tę migrację (schemat i wersja pozostają bez zmian), zatrzymuje dalsze migracje i pokazuje ekran błędu danych z możliwością ponowienia. Wcześniejsze, udane migracje pozostają zapisane.
- Gdy wersja bazy jest wyższa niż najnowsza znana aplikacji, `setupDatabase` rzuca `DatabaseVersionTooNewError` bez zmiany danych, a aplikacja prosi o aktualizację.
- Po migracjach, w osobnej transakcji, działa idempotentne uzupełnienie `product_catalog` z `product_definitions`: dodaje brakujące wpisy `specific` i nie zmienia istniejących. To krok danych, nie migracja, więc wykonuje się przy każdym starcie. Jego błąd nie cofa zatwierdzonych migracji; ponowienie uzupełnia brakujące wpisy. Migracje nie mogą zależeć od wyniku tego kroku.

### Zasady dodawania zmian

- Nigdy nie edytuj migracji, która trafiła do `main`. Każda zmiana schematu to nowy plik z kolejnym numerem, dopisany na końcu listy `migrations`.
- Jeden plik na jedną zmianę. Migracja nie otwiera własnej transakcji; robi to `runMigrations`. Migracja jest synchroniczna (`up` nie może być `async`), bo kod po `await` wykonałby się już po `COMMIT`.
- `db.execute` wykonuje tylko pierwszą instrukcję SQL z napisu i pomija resztę bez błędu. Każdą instrukcję migracji (np. każdy krok przebudowy tabeli) wykonuj osobnym wywołaniem `db.execute`.
- W nowych migracjach nie używaj `IF NOT EXISTS` do ukrywania rozbieżności — wersja w `user_version` mówi, co już istnieje.
- Zmiany, których `ALTER TABLE` nie potrafi wyrazić (zmiana typu, `NOT NULL`, `CHECK`, klucza obcego, usunięcie kolumny z ograniczeniami), wykonuj przebudową tabeli: `CREATE TABLE <tabela>_new` z nowym schematem, `INSERT INTO <tabela>_new SELECT …` z kopią danych, `DROP TABLE <tabela>`, `ALTER TABLE <tabela>_new RENAME TO <tabela>`, a następnie odtwórz indeksy tej tabeli.
- Przebudowa zakłada wyłączone klucze obce (`PRAGMA foreign_keys = OFF`, ustawiane obecnie w `openDatabase`). SQLite ignoruje zmianę `foreign_keys` wewnątrz transakcji, a każda migracja działa w transakcji otwartej przez `runMigrations`, więc nie da się ich wyłączyć w samej migracji. Przed włączeniem kluczy obcych `runMigrations` musi wyłączać je przed `BEGIN`, wykonywać `PRAGMA foreign_key_check` przed `COMMIT` i włączać je ponownie po migracjach.
- Każda nowa migracja wymaga testu w `tests/database/migrations.test.ts`, sprawdzającego przejście z poprzedniej wersji z zachowaniem danych. Po zmianie schematu zaktualizuj diagram i listę indeksów w tym dokumencie.
- Aplikacja nie ma jeszcze wydanych użytkowników, więc wyczyszczenie danych deweloperskich pozostaje dopuszczalnym obejściem przy pracy lokalnej, ale nie zastępuje migracji.

## Odczyt katalogu

- `ProductRepository.getCatalogProducts()` zwraca wszystkie produkty lokalnego katalogu, niezależnie od obecności w spiżarni.
- `findCatalogProductById(id)` odczytuje produkt przeznaczony do edycji po stabilnym identyfikatorze.
- `searchCatalogProducts(query, limit?)` wyszukuje fragment nazwy lub EAN. Domyślnie zwraca wszystkie dopasowania; pusty tekst zwraca cały katalog. Znaki `%`, `_` i `\` są traktowane dosłownie.
- Metody odczytu katalogu w `ShoppingListRepository` korzystają z tego samego API. Wyszukiwanie podpowiedzi zakupowych zachowuje limit 20 wyników.

## Usuwanie z katalogu

- `ProductRepository.deleteCatalogProduct(id)` usuwa wyłącznie nieużywany produkt po stabilnym ID. Edytor katalogu wymaga potwierdzenia usunięcia.
- Sprawdzenie powiązań i usunięcie odbywają się w jednej transakcji. Egzemplarze w `inventory` (także powiązane samym EAN), bezpośrednie pozycje zakupowe, alternatywy oraz produkty wskazujące ten wpis jako rodzica blokują usunięcie. Sprawdzamy wszystkie statusy pozycji zakupowych. Nie usuwamy ani nie odłączamy tych danych automatycznie.
- Dla produktu `specific` usuwamy wpis katalogu i lokalną definicję EAN atomowo; pozostawiona definicja odtworzyłaby wpis podczas uruchamiania aplikacji. Ponowne dodanie usuniętego produktu jest możliwe, a operacja nie zmienia danych w Open Food Facts.
- `CatalogProductDeleteError` rozróżnia `not_found`, `in_inventory`, `in_shopping_list` i `has_children`. Błąd zachowuje szkic edytora i pozwala ponowić operację. Błąd zapisu wycofuje całą transakcję.
- Potwierdzenie usunięcia jest osobnym widokiem tego samego dolnego panelu. Anulowanie i Wstecz przywracają szkic edycji wraz ze zdjęciem. Odmowa usunięcia pozostaje widoczna w potwierdzeniu i pozwala ponowić operację albo wrócić do edycji.
- Usunięcie produktu odrzuca jego niezatwierdzony szkic zdjęcia i sprząta wcześniej zapisane pliki aplikacji, które po zatwierdzeniu usunięcia nie są już używane. Pliki współdzielone, chronione przez aktywny szkic lub zapis, oraz źródła pozostają zachowane zgodnie z zasadami sprzątania zdjęć.

## Indeksy

```sql
CREATE INDEX IF NOT EXISTS idx_inventory_catalog_product
ON inventory(catalog_product_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_product_catalog_ean
ON product_catalog(product_ean)
WHERE product_ean IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_product_catalog_generic_name
ON product_catalog(kind, normalized_name)
WHERE kind = 'generic';

CREATE INDEX IF NOT EXISTS idx_shopping_list_items_list_status
ON shopping_list_items(list_id, status);

CREATE INDEX IF NOT EXISTS idx_shopping_list_items_list_order
ON shopping_list_items(list_id, sort_order, created_at);

CREATE INDEX IF NOT EXISTS idx_shopping_lists_type_locked
ON shopping_lists(type, is_locked);

CREATE INDEX IF NOT EXISTS idx_shopping_item_catalog_products_catalog
ON shopping_list_item_catalog_products(catalog_product_id);
```
