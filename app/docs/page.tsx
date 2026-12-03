// Opis API dla prowadzącego i bramki.
import type { Metadata } from "next";
import Link from "next/link";
import { OPEN_GRAPH } from "@/lib/metadata";

export const metadata: Metadata = {
  title: "RAM INVADERS · API",
  openGraph: { ...OPEN_GRAPH, title: "RAM INVADERS · API", url: "/docs" },
};

export default function Docs() {
  return (
    <main className="dokumentacja">
      <Link href="/" className="powrot">&lt; RANKING</Link>
      <h1 className="swieci">RAM INVADERS API</h1>
      <p className="wstep">
        Projekt JiPP: gra na micro:bicie, wynik przez bramkę radiową trafia do tego API i do bazy.
      </p>

      <h2 className="sekcja">POST /api/scores</h2>
      <p>Zapisuje wynik. Body (JSON):</p>
      <pre>
        {`{ "id": "19", "wynik": 50, "additionalData": "ABC" }`}
      </pre>
      <p>
        Bramka składa je z ramki radiowej <code>19|50|ABC</code>: <code>id</code> to nasz identyfikator w bramce,
        a trzeci element (nick gracza) przychodzi jako <code>additionalData</code>. Bez <code>additionalData</code>{" "}
        albo gdy jest puste, nickiem jest <code>id</code> (np. <code>{`{ "id": "ABC", "wynik": 50 }`}</code>).
      </p>
      <p>
        Nick: 1–32 znaki, bez znaków sterujących i zmieniających kierunek tekstu, z co najmniej jednym widocznym znakiem i bez niewidocznych znaków, np. spacji zerowej szerokości (emoji, także złożone, są w porządku). API zapisuje nick w jednej postaci (NFC, jedna zwykła spacja zamiast każdej grupy spacji). <code>wynik</code>: liczba całkowita 0–99999 (może
        przyjść jako tekst z samych cyfr, np. <code>&quot;50&quot;</code>).
      </p>
      <p>
        Wymaga klucza API: nagłówek <code>Authorize: &lt;klucz&gt;</code> (tak w arkuszu bramki; przechodzi też{" "}
        <code>Authorize: Bearer &lt;klucz&gt;</code>), albo <code>Authorization: Bearer &lt;klucz&gt;</code>,{" "}
        <code>X-API-Key: &lt;klucz&gt;</code>, albo <code>?key=&lt;klucz&gt;</code> w adresie. API sprawdza każde z
        tych miejsc.
      </p>
      <p>
        Odpowiedź <code>201</code> z zapisanym wynikiem, <code>200</code> z istniejącym wpisem, gdy ta sama gra
        przyszła drugi raz (duplikat), <code>400</code> z opisem błędu danych, <code>401</code> bez poprawnego
        klucza, <code>413</code> przy body większym niż 1024 bajty, <code>429</code> przy za częstych zapisach
        (nagłówek <code>Retry-After</code> podaje, po ilu sekundach spróbować) albo <code>500</code> przy błędzie
        serwera.
      </p>

      <h2 className="sekcja">Limity zapisów</h2>
      <p>
        Body najwyżej 1024 bajty (<code>413</code>). Zapis z tym samym <code>wynik</code> co ostatni wpis tego
        samego nicku z ostatnich 30 s to ta sama gra: <code>200</code> z istniejącym wpisem, bez drugiego
        wpisu, więc ponowienie żądania jest bezpieczne.
      </p>
      <p>
        Inny wynik tego samego nicku przed upływem 5 s od poprzedniego zapisu oraz więcej niż 30 nowych
        wpisów w ciągu 60 s (łącznie) dostają <code>429</code> z <code>Retry-After</code>.
      </p>
      <p>
        Limity liczą się po nicku, więc gracze grający w tym samym czasie potrzebują różnych nicków. Kilka
        micro:bitów z domyślnym nickiem <code>AAA</code> to dla API jeden gracz (<code>429</code> albo duplikat).
      </p>
      <p>
        Wszystkie adresy <code>/api</code> mają też limit 200 żądań na minutę z jednego adresu IP (reguła Firewalla
        Vercela, ustawiona w panelu, nie w kodzie). Powyżej limitu: <code>429</code>.
      </p>

      <h2 className="sekcja">GET /api/scores?limit=10</h2>
      <p>
        Zwraca ranking od najlepszego wyniku: <code>[{`{ id, playerId, score, timestamp }`}]</code>. Bez klucza.{" "}
        <code>limit</code> 1–100 z samych cyfr (większa wartość jest przycinana do 100, a 0 do 1), domyślnie 10 (także gdy to nie liczba albo liczba ujemna).
      </p>
      <p>
        <code>?sort=latest</code> zwraca ostatnie gry, od najnowszej.
      </p>
      <p>
        Odpowiedzi GET są przez kilka sekund w cache CDN, więc ranking jest opóźniony do ok. 15 s: przez kilka
        sekund po zapisie (do ok. 15 s) GET może pokazywać stan sprzed zapisu.
      </p>

      <h2 className="sekcja">GET /api/ranking</h2>
      <p>
        Dane dla strony z rankingiem w jednym żądaniu: <code>{`{ top, latest }`}</code>, czyli TOP 10 i 10
        ostatnich gier. Bez klucza, z tym samym cache CDN co wyżej. <code>500</code> przy błędzie serwera.
      </p>

      <h2 className="sekcja">DELETE /api/scores/&lt;id&gt;</h2>
      <p>
        Usuwa wynik po <code>id</code> (np. testowy albo fałszywy wpis). Wymaga osobnego klucza admina w
        nagłówku <code>Authorize</code>, <code>Authorization: Bearer &lt;klucz&gt;</code> albo <code>X-API-Key</code>. Klucz do
        zapisu wyników nie pozwala usuwać.
      </p>
      <p>
        Odpowiedź <code>200</code> z usuniętym wpisem, <code>404</code> gdy go nie ma, <code>400</code> przy
        złym <code>id</code>, <code>401</code> bez klucza admina albo <code>500</code> przy błędzie serwera.
      </p>
    </main>
  );
}
