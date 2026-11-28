// Test pamięci przy wejściu na stronę rankingu, jak automat po włączeniu: przez ok. 2 s pojawiają się kolejne linie
// sprawdzania, potem od razu strona. Raz na wizytę: flaga w sessionStorage (ta sama karta, także po przeładowaniu).
// Strona pod spodem wczytuje dane od razu, test niczego nie opóźnia.

export const KLUCZ_TESTU = "ram-invaders-test-pamieci";
export const ZAPIS_TESTU = "1";
export const TEST_MS = 2_000;

// od: kiedy linia się pojawia (ms od początku testu, z kropkami), ok: kiedy dostaje „OK”.
// LINK dostaje OK tylko wtedy, gdy przyszły już pierwsze dane z /api/ranking.
type Krok = { od: number; tekst: string; ok?: number; lacze?: boolean };
export const KROKI: Krok[] = [
  { od: 0, tekst: "RAM INVADERS" },
  { od: 250, tekst: "RAM CHECK 0000-FFFF", ok: 700 },
  { od: 850, tekst: "ROM CHECK", ok: 1200 },
  { od: 1350, tekst: "LINK", ok: 1650, lacze: true },
];

// Wszystkie linie od początku, żeby napisy nie przesuwały się, kiedy dochodzą kolejne (niewidoczne zajmują miejsce).
// kropki: linia sprawdzania („...”), ok: widać „OK”.
export type Linia = { tekst: string; widac: boolean; kropki: boolean; ok: boolean };

export function linieTestu(t: number, polaczenie: boolean): Linia[] {
  return KROKI.map((k) => ({
    tekst: k.tekst,
    widac: t >= k.od,
    kropki: k.ok !== undefined,
    // Bez danych z API LINK zostaje z kropkami: test kończy się o czasie, bez czekania na serwer
    ok: k.ok !== undefined && t >= k.ok && (!k.lacze || polaczenie),
  }));
}

// Następna chwila, w której zmienia się obraz testu, albo koniec testu
export function nastepnaZmiana(t: number) {
  const chwile = KROKI.flatMap((k) => [k.od, k.ok ?? TEST_MS]).filter((c) => c > t);
  return Math.min(TEST_MS, ...chwile);
}

export type Decyzja = {
  // wartość flagi z sessionStorage; undefined, gdy storage nie działa (np. zablokowany)
  zapis: string | null | undefined;
  // test był już pokazany od załadowania tej strony (np. powrót z opisu API)
  pokazany: boolean;
  ograniczonyRuch: boolean;
};

// Przy ograniczonym ruchu nigdy. Poza tym raz na wizytę, a bez działającego storage raz na załadowanie strony.
export function pokazacTest({ zapis, pokazany, ograniczonyRuch }: Decyzja) {
  return !ograniczonyRuch && !pokazany && zapis !== ZAPIS_TESTU;
}

// Skrypt w <head> strony (app/layout.tsx): przy kolejnym wejściu w tej samej karcie chowa test, zanim strona
// się narysuje (inaczej przez chwilę przed uruchomieniem kodu strony byłoby widać czarny ekran testu).
// Bez żadnych zmiennych: skrypt nie zostawia nic w obiekcie window.
export const SKRYPT_TESTU =
  `try{if(sessionStorage.getItem(${JSON.stringify(KLUCZ_TESTU)})===${JSON.stringify(ZAPIS_TESTU)})` +
  `document.head.appendChild(document.createElement("style")).textContent=".test-pamieci{display:none}"}catch(e){}`;
