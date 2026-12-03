# Wymagania i struktury danych

System rankingu gry RAM INVADERS na micro:bicie. Dokument uzupełnia diagram C4 (`c4-ranking.pdf`): C4 pokazuje, z czego system jest zbudowany, a tutaj jest opisane, co ma robić i jakie dane przepływają między częściami.

## Aktorzy

- **Gracz**: gra na micro:bicie i sprawdza swoje miejsce w rankingu
- **Bramka prowadzącego** (system zewnętrzny): odbiera wyniki radiem i wysyła je do API
- **Widz**: ogląda ranking na stronie albo na wyświetlaczu
- **Administrator** (autor projektu): usuwa niechciane wpisy z rankingu

## Wymagania funkcjonalne

### Gra (micro:bit)

| Nr | Wymaganie |
| --- | --- |
| WF-01 | Gracz porusza statkiem w dolnym rzędzie przyciskami A (w lewo) i B (w prawo), a A+B strzela. Na ekranie jest najwyżej jeden pocisk. |
| WF-02 | Z góry spadają kości RAM: DDR4 (przygaszona) pada po 1 trafieniu i daje 1 pkt, DDR5 (jasna) po 2 trafieniach i daje 3 pkt. |
| WF-03 | Kość, która doleci do dolnego rzędu, zabiera życie. Gracz ma 3 życia, a jasność statku pokazuje, ile zostało. |
| WF-04 | Raz na grę gracz może potrząsnąć micro:bitem, żeby usunąć wszystkie kości z ekranu (Garbage Collector). |
| WF-05 | Każda zestrzelona kość przyspiesza grę. Przeciętna partia trwa około minuty. |
| WF-06 | Po grze gracz wybiera nick z 3 liter: przed każdą literą widać jej numer (1–3), A/B zmienia literę, A+B ją zatwierdza. Nick zostaje na następną grę. Napisy po przegranej (OUT OF MEMORY i wynik) można pominąć przyciskiem. |
| WF-07 | Po zatwierdzeniu nicku micro:bit wysyła wynik radiem do bramki (grupa 67) dokładnie raz na rozgrywkę, jedną ramką `ID\|WYNIK\|NICK` (np. `19\|123\|ABC`, opis niżej w strukturach danych), i pokazuje nick z wynikiem. Ramkę sprawdza przed wysłaniem: przy pustym albo złym `ID` lub nicku, niecałkowitym wyniku albo ramce dłuższej niż 19 znaków nic nie wysyła i pokazuje krzyżyk. |

### API

| Nr | Wymaganie |
| --- | --- |
| WF-08 | API przyjmuje wynik (`POST /api/scores`) tylko z poprawnym kluczem API (w `Authorize`, `Authorization`, `X-API-Key` albo `?key=`; sprawdzane jest każde z tych miejsc). Bez klucza odpowiada `401`, zanim przeczyta body. Body większe niż 1024 bajty dostaje `413` (według `Content-Length` albo po przeczytaniu 1024 bajtów, gdy nagłówka nie ma). |
| WF-09 | API odrzuca niepoprawne dane z opisem błędu (`400`): nick (`additionalData`, a bez niego `id`) musi mieć 1–32 znaki, bez znaków sterujących i zmieniających kierunek tekstu, z co najmniej jednym widocznym znakiem i bez niewidocznych i formatujących znaków (spacja zerowej szerokości, miękki dywiz, BOM, wypełniacze; ZWJ tylko między emoji, znaki tagów tylko we flagach Anglii, Szkocji i Walii, selektory wariantów tylko po emoji, w keycapie albo po znaku CJK), `wynik` musi być liczbą całkowitą 0–99999 (jako tekst tylko z samych cyfr). |
| WF-10 | API zapisuje wynik w bazie (`201`). Unikalne `id` wpisu i czas zapisu nadaje baza. Zapis z tym samym wynikiem co ostatni wpis tego nicku z ostatnich 30 s to ta sama gra: API odpowiada `200` z tym wpisem i nie dopisuje drugiego. Za częste zapisy dostają `429` z `Retry-After` (limity niżej, w wymaganiach niefunkcjonalnych). |
| WF-11 | API zwraca ranking (`GET /api/scores`) od najlepszego wyniku. Przy remisie wyżej jest ten, kto zagrał wcześniej. Liczbę wyników ustawia `limit` (1–100 z samych cyfr, większa wartość jest przycinana do 100, a 0 do 1; brak albo coś innego, także liczba ujemna, daje 10). Odpowiedź może być do ok. 15 s stara (cache CDN). |
| WF-12 | API zwraca ostatnie gry (`GET /api/scores?sort=latest`), a dla strony TOP 10 i ostatnie gry w jednym żądaniu (`GET /api/ranking`). Też z cache CDN (do ok. 15 s). |
| WF-13 | Administrator może usunąć wynik po `id` (`DELETE /api/scores/{id}`) osobnym kluczem admina (w nagłówku `Authorize`, `Authorization` albo `X-API-Key`, nigdy w adresie). Klucz bramki nie pozwala usuwać, a gdy oba klucze w konfiguracji są takie same, usuwanie jest zablokowane. Usunięty wpis może jeszcze przez ok. 15 s być widoczny w rankingu (cache CDN). |

### Ranking

| Nr | Wymaganie |
| --- | --- |
| WF-14 | Strona pokazuje 10 najlepszych wyników i ostatnią grę, odświeża się co 5 s bez przeładowania. Po godzinie bez nowej gry i bez ruchu na stronie pyta API co 30 min (czuwanie), a kliknięcie albo powrót do karty od razu ją budzi. |
| WF-15 | Nowe wyniki (wszystkie od poprzedniego odświeżenia) są wyróżnione na stronie: migają, a przy wyłączonych animacjach są podświetlone. Usunięcie wpisu nie wyróżnia starszej gry. Wiersze, które zmieniły miejsce, przeskakują ze starego miejsca na nowe skokowo (co ok. 8 px przez 0,5 s, jak na starym sprzęcie). Nowy wiersz nie wjeżdża, tylko miga, a wiersz, który wypadł z TOP 10, znika. Pierwsze pobranie i zmiana rozmiaru okna niczego nie przesuwają. |
| WF-16 | Gdy strona traci połączenie z API, pokazuje komunikat „BRAK SYGNAŁU Z SERWERA”, a przy działającym połączeniu zachęca do gry. |
| WF-17 | Wyświetlacz fizyczny pokazuje 5 najlepszych wyników i odświeża je co 10 s. **Planowane**, sprzęt do ustalenia. |
| WF-18 | Nowa gra na 1. miejscu z wynikiem wyższym od dotychczasowego rekordu (więc większym od 0) otwiera na 5 s ekran NEW HIGH SCORE z nickiem i wynikiem. Klik albo Escape zamyka go wcześniej. Pod ekranem zostaje stara tabela, a nowe dane (także te, które przyjdą w trakcie) wchodzą po jego zamknięciu, więc widać przesunięcie wierszy, a nowe gry migają w całości (wyróżnienie trwa jeszcze jedno pytanie bez nowych gier). Wyższy rekord w trakcie podmienia ekran (od nowa 5 s), niższa albo równa gra czeka. Strona pod ekranem jest nieaktywna, a fokus wraca po jego zamknięciu. Przejście na inną podstronę zamyka ekran, a po powrocie nic z niego nie wraca. Remis, wynik 0, usunięcie wpisu i pierwsze pobranie nie otwierają ekranu. Czytnik ekranu dostaje komunikat „Nowy rekord: NICK, WYNIK pkt” z osobnego regionu, który nie jest częścią nieaktywnej strony. |
| WF-19 | Na dużym ekranie (od 1250×760, jak tryb projektora) po 30 s bez nowej gry i bez kliknięcia albo klawisza (liczone od pierwszych danych rankingu po wejściu na stronę, także po powrocie z opisu API, a jeśli wtedy trwa jeszcze test pamięci z WF-24, od jego końca) w miejscu tabeli leci pokaz jak na automacie, w kółko: demo gry, migający napis GAME OVER, tabela HIGH SCORES przez 20 s i znowu demo. Każde demo to nowa partia bota od 3 żyć, za każdym razem inna, na matrycy 5×5 według zasad i tempa gry, z zachętą do gry i punktacją DDR4/DDR5. Demo trwa, aż bot straci ostatnie życie, najwyżej 20 s, a GAME OVER miga przez 2,5 s. Nowa gra, kliknięcie i klawisz w każdej chwili pokazu od razu wracają do tabeli i liczą 30 s od nowa. Pokazu nie ma na telefonie i w małym oknie, przy ustawieniu „ogranicz ruch” (WF-21), przy braku połączenia z API, w karcie w tle ani w trakcie ekranu rekordu i testu pamięci, a kiedy te przeszkody znikną, 30 s liczy się od nowa. Tabela zostaje pod pokazem dla czytnika ekranu. |
| WF-20 | Strona ma dźwięk 8-bit (fala prostokątna, cicho, bez plików): dwa krótkie sygnały przy nowej grze i fanfara C-E-G-C przy rekordzie, przy kilku nowych grach naraz jeden dźwięk (rekord ma pierwszeństwo). Pokaz jest cichy. Dźwięk jest domyślnie wyłączony, włącza go przycisk „DŹWIĘK: WYŁ/WŁ”, a wybór zostaje w przeglądarce. Po przeładowaniu z włączonym dźwiękiem gra on od pierwszego kliknięcia na stronie (wymóg przeglądarki). |
| WF-21 | Przy ustawieniu systemu „ogranicz ruch” (`prefers-reduced-motion`) strona nie miga, nie przesuwa wierszy, nie zmienia kolorów na ekranie rekordu, nie pokazuje testu pamięci, nie włącza pokazu, a gwiazdy w tle stoją i nie migają. Dźwięk działa, jeśli jest włączony. Karta w tle niczego nie animuje (także gwiazd) i nic nie gra. |
| WF-22 | Na całej stronie (także na ekranie rekordu i w opisie API) leży warstwa kineskopu: poziome ciemne linie (pas przez jedną trzecią okresu, 1 px co 3 px na zwykłym ekranie), ciemniejsze rogi i lekka czerwona poświata od krawędzi. Linie są liczone w pikselach ekranu, więc przy skali ekranu albo powiększeniu w przeglądarce (np. 125 %, 150 %) są równe, bez prążków. Warstwa nie przyjmuje kliknięć i czytnik ekranu jej nie widzi. Przy ustawieniu wysokiego kontrastu (`prefers-contrast: more`) i wymuszonych kolorach (`forced-colors`) jej nie ma. |
| WF-23 | Pod treścią strony rankingu są gwiazdy: pikselowe kwadraty 2–4 px (głównie przygaszona biel, trochę czerwieni i żółci) w trzech warstwach, zawsze w tym samym układzie. Na dużym ekranie (jak w WF-19) jadą powoli w dół, dalsze wolniej: 15, 30 i 60 px/s, zawsze o 1 piksel w rytmie klatek (przy 60 Hz dalsza warstwa co 4 klatki, środkowa co 2, bliższa co klatkę; przy 120 Hz co 8, 4 i 2), bez skoków o kilka pikseli naraz. Zegar ekranu nigdy nie chodzi dokładnie równo z zegarem animacji, więc strona co ok. 2 s sprawdza fazę ruchu i poprawia ją, gdy odjedzie o ponad 1 ms; prędkość dopasowuje się wtedy do ekranu (np. przy 59,94 Hz 59,94 px/s). W każdej warstwie co trzecia gwiazda miga jak na starym automacie: co chwilę twardo gaśnie (bez ściemniania, prawie do zera, na ok. 14 % okresu; w dalszej i bliższej warstwie co 1,6 s, ale w innych chwilach, w środkowej co 2,3 s), reszta świeci stale. Przy skali ekranu 1 i 2 (zwykły monitor, projektor, ekran Retina) gwiazdy stoją zawsze na całych pikselach i są ostre; przy skali ułamkowej (np. 125 % czy 150 % w systemie) mogą przy kolejnych przesunięciach na chwilę lekko się rozmywać. Na telefonie, w małym oknie, przy ograniczonym ruchu i w karcie w tle stoją i nie migają. Napisy mają czarną obwódkę, więc gwiazda nie dotyka liter. W opisie API gwiazd nie ma, przy wysokim kontraście i wymuszonych kolorach też nie. |
| WF-24 | Przy pierwszym wejściu na stronę rankingu w danej karcie przez ok. 2 s (liczone od wejścia, więc przy wolnym łączu test kończy się zaraz po wczytaniu strony) widać test pamięci jak w automacie po włączeniu: RAM INVADERS, potem po kolei RAM CHECK 0000-FFFF ... OK, ROM CHECK ... OK i LINK ... OK, a po nim od razu strona. LINK dostaje OK, kiedy przyszły pierwsze dane z API; jeśli nie zdążą, zostają kropki i test kończy się bez czekania. Klik albo klawisz pomija test, a nowa gra z API kończy go od razu (ekran rekordu ma pierwszeństwo). Dane wczytują się w tym czasie normalnie, czytnik ekranu ma całą stronę pod spodem, a test nie bierze fokusu. Przy kolejnym wejściu w tej samej karcie (także po przeładowaniu) testu nie ma; gdy przeglądarka nie pozwala nic zapisać, test jest raz na załadowanie strony. Karta otwarta w tle czeka z testem, aż ktoś ją zobaczy. |
| WF-25 | Na dużym ekranie w lewym dolnym rogu jest napis CREDIT 00, a w trakcie pokazu w miejscu zachęty migają na zmianę INSERT COIN i GRAJ NA MICRO:BICIE (nigdy oba naraz). To dekoracja jak na automacie (monet nie ma), czytnik ekranu jej nie czyta. |

## Wymagania niefunkcjonalne

- **Bezpieczeństwo**: klucze są tylko w zmiennych środowiskowych serwera, nie w kodzie. Klucz porównywany jest w stałym czasie. Brak skonfigurowanego klucza albo klucz krótszy niż 32 znaki blokuje operację, a odpowiedź `500` nie zdradza, którego klucza brakuje (szczegół jest tylko w logu). Dane sprawdza API, a dodatkowo `CHECK` w bazie. Strona wysyła nagłówki bezpieczeństwa (CSP, `nosniff`, `Referrer-Policy`), a logi błędów nie zawierają haseł.
- **Uprawnienia**: dwa klucze z różnymi uprawnieniami. Klucz zapisu tylko dopisuje, klucz admina tylko usuwa.
- **Wydajność**: odpowiedź API w ok. 0,2 s. Ruch i migotanie gwiazd liczy kompozytor przeglądarki: gotowe warstwy są przesuwane i przygaszane bez rysowania od nowa i bez przeliczania układu strony, więc zajęty kod strony (pokaz) nie szarpie ruchu; strona tylko co ok. 2 s sprawdza fazę ruchu. Migające gwiazdy każdej warstwy to osobna warstwa na cały ekran, więc koszt rośnie z liczbą pikseli ekranu. W porównaniu z gwiazdami przesuwanymi co 125 ms (bez migotania) w trybie projektora przy 1920×1080 to ok. 3–4 % jednego rdzenia procesora i ok. 40 MB pamięci obrazu więcej, a przy 4K i na ekranie Retina ok. 5 % rdzenia i 100–160 MB; poza trybem projektora nic. Ranking korzysta z indeksu `(score DESC, timestamp ASC)`, a ostatnie gry z indeksu `(timestamp DESC, id DESC)`.
- **Kompatybilność**: gra działa na micro:bicie V1 i V2 (uniwersalny plik `.hex`).
- **Koszt**: hosting (Vercel) i baza (Neon) na darmowych planach z miesięcznymi limitami (m.in. 1 mln wywołań funkcji, 100 godzin pracy bazy). Dlatego strona pyta jednym żądaniem co 5 s, a w czuwaniu co 30 min, żeby baza mogła zasnąć. Ekran rekordu, pokaz, dźwięk, przesuwanie wierszy i test pamięci działają w przeglądarce na danych z tego samego żądania, więc nie dokładają zapytań.
- **Wdrażanie**: każdy push na `main` automatycznie buduje i wdraża nową wersję. Nieudany build nie zastępuje działającej wersji.
- **Limity (ochrona przed nadużyciem)**: skrypt ani pętla w Postmanie nie mogą zalać rankingu ani wyczerpać darmowych planów. Body zapisu ma najwyżej 1024 bajty (`413`). Powtórka ostatniego wpisu nicku (ten sam wynik w ciągu 30 s) nie tworzy nowego wpisu (`200` z istniejącym). Inny wynik tego samego nicku przed upływem 5 s od poprzedniego zapisu i więcej niż 30 nowych wpisów w ciągu 60 s (łącznie) dostają `429` z `Retry-After`. Limity sprawdza baza w jednej transakcji z blokadą, więc działają także przy równoległych żądaniach. Publiczne odczyty mają cache CDN: odpowiedź jest świeża przez 5 s, a przez kolejne 25 s CDN oddaje ją dalej i w tle pobiera nową. Funkcja i baza dostają więc najwyżej jedno pytanie na ok. 5 s niezależnie od liczby widzów, a strona (pyta co 5 s) pokazuje dane najwyżej ok. 15 s stare. Przez kilka sekund po zapisie (do ok. 15 s) GET może pokazywać stan sprzed zapisu, a pierwsze pytanie po dłuższej przerwie może jeszcze dostać zapamiętaną odpowiedź (najwyżej 30 s starą). Dodatkowo reguła Firewalla Vercela (ustawiana w panelu, nie w repo) zatrzymuje więcej niż 200 żądań do `/api` na minutę z jednego IP (`429`), zanim wywołają funkcję. Każdy udany zapis i usunięcie zostawia w logach jedną linię (id, nick, wynik), a sprzątanie po zalewie opisuje README.

## Komunikacja

| Od | Do | Co | Jak | Kiedy |
| --- | --- | --- | --- | --- |
| Gra (micro:bit) | Bramka | ramka `ID\|WYNIK\|NICK` | radio micro:bit, grupa 67, `radio.sendString` | raz po zatwierdzeniu nicku |
| Bramka | API | wynik do zapisu | HTTPS `POST /api/scores`, JSON, klucz API w nagłówku `Authorize` | po odebraniu ramki |
| API | Baza | zapis, odczyt, usunięcie | SQL przez HTTPS (sterownik Neon) | przy każdym żądaniu |
| Strona | API | ranking i ostatnie gry | HTTPS `GET /api/ranking`, JSON | co 5 s (w czuwaniu co 30 min) |
| Wyświetlacz | API | 5 najlepszych wyników | HTTPS `GET /api/scores?limit=5`, JSON | co 10 s (planowane) |
| Administrator | API | usunięcie wyniku | HTTPS `DELETE /api/scores/{id}`, klucz admina | ręcznie |

## Struktury danych

### 1. Ramka radiowa (powstaje na micro:bicie)

Tekst `ID|WYNIK|NICK`, np. `19|123|ABC`, wysyłany w grupie radiowej 67 przez `radio.sendString`, jeden pakiet na rozgrywkę. Cała ramka ma najwyżej 19 znaków (limit `radio.sendString`, dłuższy tekst radio obcina). Gra składa ją w jednej funkcji (`ramka` w `microbit/main.ts`) i sprawdza przed wysłaniem; złej ramki nie wysyła.

| Pole | Typ | Opis |
| --- | --- | --- |
| `ID` | tekst | nasz identyfikator w bramce prowadzącego: `19`. Niepusty, tylko widoczne znaki ASCII, bez `\|`, spacji i końców linii |
| `WYNIK` | liczba całkowita | zapisana cyframi (ujemna z `-`, np. `-5`); gra wysyła 0–99999, bo tyle przyjmuje API |
| `NICK` | tekst | 3 wielkie litery wybrane po grze; bramka przekazuje go do API jako `additionalData` |

### 2. Żądanie zapisu (powstaje w bramce)

`POST /api/scores`, klucz w nagłówku `Authorize: <klucz>` (tak w arkuszu bramki; przechodzi też `Authorize: Bearer <klucz>`), albo w `Authorization: Bearer <klucz>`, `X-API-Key` lub `?key=` w adresie. Bez klucza albo ze złym kluczem: `401`.

```json
{ "id": "19", "wynik": 123, "additionalData": "ABC" }
```

| Pole | Typ | Opis |
| --- | --- | --- |
| `id` | tekst | nasz identyfikator w bramce (`19`); nickiem jest tylko wtedy, gdy nie ma `additionalData` |
| `additionalData` | tekst (albo liczba) | nick gracza (trzeci element ramki), 1–32 znaki, bez znaków sterujących i zmieniających kierunek tekstu, z co najmniej jednym widocznym znakiem i bez niewidocznych znaków (emoji, także złożone, są w porządku) |
| `wynik` | liczba całkowita | 0–99999, może przyjść jako tekst z samych cyfr (`"123"`) |

### 3. ScoreDto (powstaje w API po walidacji)

| Pole | Typ | Skąd |
| --- | --- | --- |
| `playerId` | string | z pola `additionalData` (bez niego albo gdy jest puste: z `id`): bez spacji na brzegach, w postaci NFC, każda grupa spacji (także twardych) zamieniona na jedną zwykłą |
| `score` | number | z pola `wynik` |

### 4. Wiersz tabeli `scores` (powstaje w bazie)

| Kolumna | Typ | Ograniczenia |
| --- | --- | --- |
| `id` | uuid | klucz główny, `DEFAULT gen_random_uuid()` |
| `player_id` | varchar(32) | `NOT NULL` |
| `score` | integer | `NOT NULL`, `CHECK (score BETWEEN 0 AND 99999)` |
| `timestamp` | timestamptz | `NOT NULL`, `DEFAULT now()` |

`id` i `timestamp` nadaje baza, bo micro:bit nie ma zegara ani generatora UUID.

### 5. Wynik zwracany przez API (Score)

```json
{ "id": "3f2b8c1e-7a4d-4c2b-9e1f-0a6b5c4d3e2f", "playerId": "ABC", "score": 123, "timestamp": "2026-11-23T13:09:54.827Z" }
```

`GET /api/scores` zwraca tablicę takich obiektów, a `POST` (`201` dla nowego wpisu, `200` dla duplikatu) i `DELETE` (`200`) zwracają jeden. `GET /api/ranking` zwraca obiekt `{ "top": Score[], "latest": Score[] }` (TOP 10 i 10 ostatnich gier).

### 6. Błąd

```json
{ "error": "opis błędu" }
```

| Kod | Kiedy |
| --- | --- |
| `400` | niepoprawne dane albo `id` |
| `401` | brak klucza albo zły klucz |
| `404` | nie ma wyniku o takim `id` (usuwanie) |
| `413` | body zapisu większe niż 1024 bajty |
| `429` | za częste zapisy (inny wynik tego samego nicku przed upływem 5 s od poprzedniego zapisu albo ponad 30 wpisów w minucie); nagłówek `Retry-After` podaje, po ilu sekundach spróbować |
| `500` | błąd bazy albo zła konfiguracja kluczy na serwerze (ogólny komunikat, szczegół w logu) |
