// Ekran pokazowy jak na automacie: po 30 s bez nowej gry i bez ruchu na stronie w miejscu tabeli gra bot,
// a potem w kółko: GAME OVER, tabela HIGH SCORES przez 20 s i znowu demo.
import { DEMO_MS } from "./demo";

// Duży ekran (projektor, monitor). Musi się zgadzać z media query trybu TV w app/globals.css
// (układ w dwóch kolumnach), bo pokaz zajmuje miejsce tabeli w prawej kolumnie.
export const DUZY_EKRAN = "(min-width: 1250px) and (min-height: 760px)";
export const OGRANICZONY_RUCH = "(prefers-reduced-motion: reduce)";

export const PO_BEZCZYNNOSCI_MS = 30_000;
export const GAME_OVER_MS = 2_500;
export const TABELA_MS = 20_000;

// czeka: tabela, zanim minie 30 s bez ruchu; demo: partia bota; koniec: miga GAME OVER; tabela: HIGH SCORES między rundami
export type Faza = "czeka" | "demo" | "koniec" | "tabela";

// od: początek fazy (ms zegara monotonicznego, performance.now). seria: numer rundy demo, z którego bierze się
// ziarno partii. Rośnie przy każdym demo i aktywność go nie zeruje, więc każdy pokaz to inna partia.
export type Cykl = { faza: Faza; od: number; seria: number };

// Demo trwa najwyżej DEMO_MS, a wcześniej kończy je przegrana bota (koniecDema)
const DLUGOSC: Record<Faza, number> = {
  czeka: PO_BEZCZYNNOSCI_MS,
  demo: DEMO_MS,
  koniec: GAME_OVER_MS,
  tabela: TABELA_MS,
};
const NASTEPNA: Record<Faza, Faza> = { czeka: "demo", demo: "koniec", koniec: "tabela", tabela: "demo" };

// Pokaz znów możliwy (pierwsze dane po wejściu na stronę rankingu albo po powrocie z innej podstrony, koniec
// przeszkody, np. ekranu rekordu): 30 s liczy się od teraz
export function startCyklu(teraz: number, seria = 0): Cykl {
  return { faza: "czeka", od: teraz, seria };
}

// Nowa gra, kliknięcie, klawisz, powrót do karty: w każdej fazie od razu tabela i 30 s od nowa
export function ruchCyklu(c: Cykl, teraz: number): Cykl {
  return startCyklu(teraz, c.seria);
}

// Bot stracił ostatnie życie: od tej chwili GAME OVER. Poza demo (np. po limicie czasu albo po aktywności)
// spóźniona wiadomość nic nie zmienia.
export function koniecDema(c: Cykl, teraz: number): Cykl {
  if (c.faza !== "demo") return c;
  return { faza: "koniec", od: Math.min(teraz, c.od + DEMO_MS), seria: c.seria };
}

// Faza teraz i za ile ms sprawdzić znowu. Spóźniony timer przechodzi przez wszystkie fazy, które minęły.
export function krokCyklu(c: Cykl, teraz: number): { cykl: Cykl; doZmiany: number } {
  let k = c;
  while (teraz - k.od >= DLUGOSC[k.faza]) {
    const faza = NASTEPNA[k.faza];
    k = { faza, od: k.od + DLUGOSC[k.faza], seria: faza === "demo" ? k.seria + 1 : k.seria };
  }
  return { cykl: k, doZmiany: k.od + DLUGOSC[k.faza] - teraz };
}

// Demo i GAME OVER zasłaniają tabelę, w pozostałych fazach widać tabelę
export function widacPokaz(f: Faza) {
  return f === "demo" || f === "koniec";
}

export type Warunki = {
  duzyEkran: boolean;
  ograniczonyRuch: boolean;
  // karta na wierzchu
  widoczna: boolean;
  // dane z API przychodzą (nie „BRAK SYGNAŁU” i nie wczytywanie)
  polaczenie: boolean;
  // otwarty ekran rekordu
  rekord: boolean;
  // trwa test pamięci przy wejściu (30 s liczy się od jego końca)
  test: boolean;
};

// Pokaz tylko na dużym ekranie (na telefonie i w małym oknie nie przeszkadza w czytaniu), bez ograniczonego
// ruchu, na widocznej karcie, przy działającym API i nie w trakcie ekranu rekordu ani testu pamięci
export function moznaPokazac(w: Warunki) {
  return w.duzyEkran && !w.ograniczonyRuch && w.widoczna && w.polaczenie && !w.rekord && !w.test;
}
