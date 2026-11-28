"use client";

// Test pamięci przy wejściu na stronę rankingu (lib/test-pamieci.ts): czarny ekran z liniami sprawdzania nad stroną,
// poza powiększeniem trybu TV. Strona pod spodem działa normalnie: pyta API, a czytnik ekranu ma ją całą (warstwa jest
// aria-hidden i nie ma nic, co bierze fokus). Klik albo klawisz pomija test, nowa gra z API kończy go od razu
// (ekran rekordu ma pierwszeństwo). Do końca testu pokaz nie startuje, więc 30 s bezczynności liczy się od jego końca.
// Na serwerze test jest zawsze w HTML (pierwsza linia), a w przeglądarce przed pierwszym rysowaniem zapada decyzja,
// czy go pokazać; przy kolejnym wejściu w tej samej karcie chowa go wcześniej skrypt w <head> (app/layout.tsx).
// Karta otwarta w tle czeka z testem, aż ktoś ją zobaczy.
import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { OGRANICZONY_RUCH } from "@/lib/atrakcja";
import { KLUCZ_TESTU, linieTestu, nastepnaZmiana, pokazacTest, TEST_MS, ZAPIS_TESTU } from "@/lib/test-pamieci";
import { useZamontowany } from "./przegladarka";

type Test = {
  // test widać albo decyzja jeszcze nie zapadła
  trwa: boolean;
  // przyszły pierwsze dane z API (LINK ... OK)
  polaczenie: () => void;
  // nowa gra: koniec testu od razu
  przerwij: () => void;
};

const TestKontekst = createContext<Test>({ trwa: false, polaczenie: () => {}, przerwij: () => {} });

export function useTestPamieci() {
  return useContext(TestKontekst);
}

// Bez działającego sessionStorage test pokazuje się raz na załadowanie strony (powrót z opisu API go nie powtarza)
let pokazanyWTymZaladowaniu = false;

type Stan = "start" | "trwa" | "koniec";

export default function TestPamieci({ children }: { children: ReactNode }) {
  const [stan, setStan] = useState<Stan>("start");
  const [t, setT] = useState(0);
  const [lacze, setLacze] = useState(false);
  // Początek testu (performance.now) i decyzja: raz na zamontowanie, także gdy Strict Mode powtarza efekty
  const start = useRef(0);
  const decyzja = useRef<boolean | null>(null);
  // Pierwszy render to hydracja HTML z serwera (wejście na stronę), a nie przejście z innej podstrony
  const zamontowany = useZamontowany();
  const zSerwera = useRef(!zamontowany);

  const zakoncz = useCallback(() => setStan("koniec"), []);
  const polaczenie = useCallback(() => setLacze(true), []);

  useLayoutEffect(() => {
    if (stan !== "start") return;
    const decyduj = (poCzekaniu: boolean) => {
      if (decyzja.current === null) {
        let zapis: string | null | undefined;
        try {
          zapis = sessionStorage.getItem(KLUCZ_TESTU);
        } catch {
          zapis = undefined;
        }
        decyzja.current = pokazacTest({ zapis, pokazany: pokazanyWTymZaladowaniu, ograniczonyRuch: window.matchMedia(OGRANICZONY_RUCH).matches });
        if (decyzja.current) {
          pokazanyWTymZaladowaniu = true;
          // Test z HTML z serwera widać od pierwszego malowania, więc 2 s liczą się od startu nawigacji (od niego liczy
          // performance.now): przy wolnym łączu i późnej hydracji test kończy się od razu i nie zasłania danych.
          // Po przejściu z innej podstrony i w karcie, która czekała w tle: od teraz.
          start.current = zSerwera.current && !poCzekaniu ? 0 : performance.now();
          try {
            sessionStorage.setItem(KLUCZ_TESTU, ZAPIS_TESTU);
          } catch {
            // Bez sessionStorage: raz na załadowanie strony
          }
        }
      }
      setStan(decyzja.current ? "trwa" : "koniec");
    };
    if (!document.hidden) {
      decyduj(false);
      return;
    }
    // Karta otwarta w tle: test (i flaga „już był”) dopiero wtedy, kiedy ktoś ją zobaczy
    const pokazana = () => {
      if (!document.hidden) decyduj(true);
    };
    document.addEventListener("visibilitychange", pokazana);
    return () => document.removeEventListener("visibilitychange", pokazana);
  }, [stan]);

  // Kolejne linie co do chwili zmiany. Efekt układu: po powrocie z innej podstrony (Next.js chowa wtedy stronę,
  // zamiast ją odmontować) test, którego czas minął, znika przed narysowaniem, zamiast mignąć.
  useLayoutEffect(() => {
    if (stan !== "trwa") return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const plan = () => {
      const teraz = performance.now() - start.current;
      if (teraz >= TEST_MS) {
        setStan("koniec");
        return;
      }
      setT(teraz);
      timer = setTimeout(plan, Math.max(1, Math.ceil(nastepnaZmiana(teraz) - teraz)));
    };
    plan();
    window.addEventListener("keydown", zakoncz);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", zakoncz);
    };
  }, [stan, zakoncz]);

  const trwa = stan !== "koniec";
  const wartosc = useMemo(() => ({ trwa, polaczenie, przerwij: zakoncz }), [trwa, polaczenie, zakoncz]);

  return (
    <TestKontekst.Provider value={wartosc}>
      {/* Przed stroną w HTML: przeglądarka, która narysuje coś w trakcie wczytywania, narysuje już test.
          Klik w test kończy go i nie trafia w nic pod spodem. */}
      {/* Osobny element od chwili startu testu: zapasowe znikanie po 5 s (CSS) liczy się od startu, a nie od wczytania
          strony, które w karcie otwartej w tle mogło być dużo wcześniej */}
      {trwa && (
        <div key={stan} className="test-pamieci" aria-hidden onClick={zakoncz}>
          <div className="test-linie">
            {linieTestu(t, lacze).map((l, i) => (
              <p key={l.tekst} className={[i === 0 && "test-tytul swieci", !l.widac && "ukryta"].filter(Boolean).join(" ") || undefined}>
                {l.tekst}
                {l.kropki && (
                  <>
                    {" ..."}
                    <span className={l.ok ? "test-ok" : "test-ok ukryta"}> OK</span>
                  </>
                )}
              </p>
            ))}
          </div>
        </div>
      )}
      {children}
    </TestKontekst.Provider>
  );
}
