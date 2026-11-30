// Gwiazdy w tle strony rankingu: trzy warstwy pikselowych kwadratów, które na dużym ekranie jadą powoli w dół,
// dalsze wolniej od bliższych (paralaksa), a część z nich miga jak na starych automatach. Każda warstwa to kafel
// powtarzany na całym ekranie. Układ pochodzi z generatora z ziarnem, więc serwer i przeglądarka rysują to samo,
// a strona wygląda tak samo przy każdym wejściu.
import { DUZY_EKRAN } from "./atrakcja";
import { losuj } from "./demo";

// Każda warstwa przesuwa się zawsze o 1 piksel CSS, tylko co inny czas: przy 60 Hz bliższa co klatkę, środkowa
// co 2, dalsza co 4 klatki (przy 120 Hz co 2, 4 i 8). Gwiazdy stoją więc zawsze na całych pikselach CSS (przy skali
// ekranu 1 i 2 także na całych pikselach ekranu, więc są ostre), a ruch nie skacze o kilka pikseli naraz.
// Przeglądarka liczy położenie z czasu klatki. Gdyby przesunięcie wypadało w samej chwili klatki (krok bliższej
// warstwy to dokładnie jedna klatka 60 Hz), drobne różnice w czasie klatek dawałyby na zmianę 0 i 2 piksele.
// Animacja zaczyna się więc o pół klatki 120 Hz wcześniej: każde przesunięcie wypada w połowie między klatkami
// 120 Hz, a przy 60 Hz co najmniej ćwierć klatki od każdej z nich.
export const FAZA_MS = 1000 / 240;

// Faza jest dobra na starcie, ale klatki przychodzą w rytmie ekranu, a ten nigdy nie jest dokładnie 60 Hz (np. 16,666 ms,
// 59,94 Hz w telewizorach, ±50 ppm w zwykłych ekranach): chwile klatek powoli odjeżdżają od połowy między przesunięciami
// i po minucie–dwóch trafiają w ich granice, a wtedy znowu wychodzą skoki 0 i 2 px na zmianę. Strona co KOREKTA_CO_MS
// sprawdza więc fazę w chwili klatki i gdy odjechała o ponad KOREKTA_PROG_MS, przesuwa start animacji o ten błąd.
// Przesunięcie nie wychodzi poza bieżącą połowę klatki 120 Hz, a przesunięcia warstw wypadają zawsze na granicach
// takich połówek, więc korekta nie rusza gwiazd w tej klatce; prędkość dopasowuje się do ekranu (przy 59,94 Hz 59,94 px/s).
export const KOREKTA_CO_MS = 2000;
export const KOREKTA_PROG_MS = 1;

// O ile przesunąć start animacji ruchu (ms, 0 gdy faza mieści się w progu). czasKlatki i start na tej samej osi czasu
// (document.timeline), opoznienie to animation-delay animacji.
export function przesuniecieStartu(czasKlatki: number, start: number, opoznienie: number) {
  const siatka = 2 * FAZA_MS;
  const faza = (((czasKlatki - start - opoznienie) % siatka) + siatka) % siatka;
  const blad = faza - FAZA_MS;
  return Math.abs(blad) > KOREKTA_PROG_MS ? blad : 0;
}

// Animacja ruchu warstwy: tyle, ile potrzebuje korekta (spełnia to Animation z przeglądarki)
export type AnimacjaRuchu = {
  startTime: CSSNumberish | null;
  readonly playState: string;
  readonly effect: { getTiming(): { delay?: number } } | null;
};

// Korekta fazy w klatce o czasie czasKlatki (document.timeline): błąd z pierwszej jadącej animacji ruchu, start
// wszystkich jadących przesunięty o tyle samo, więc warstwy zostają zgrane. Zwraca przesunięcie (0: bez zmian).
export function korygujFaze(animacje: AnimacjaRuchu[], czasKlatki: number) {
  const jada = animacje.filter((a) => a.playState === "running" && typeof a.startTime === "number");
  if (jada.length === 0) return 0;
  const p = przesuniecieStartu(czasKlatki, jada[0].startTime as number, Number(jada[0].effect?.getTiming().delay ?? 0));
  if (p !== 0) for (const a of jada) a.startTime = (a.startTime as number) + p;
  return p;
}

// Kiedy gwiazdy jadą i migają: warunek bloku animacji w app/globals.css
export const ANIMACJA = `${DUZY_EKRAN} and (prefers-reduced-motion: no-preference)`;
// Kiedy działa korekta fazy: gwiazdy jadą i w ogóle są na ekranie (przy wysokim kontraście i wymuszonych kolorach
// app/globals.css je chowa, wtedy nie ma czego poprawiać, a pętla tylko zużywałaby procesor)
export const RUCH = `${ANIMACJA} and (not (prefers-contrast: more)) and (not (forced-colors: active))`;

export type Gwiazda = { x: number; y: number; rozmiar: number; kolor: string; miga: boolean };
export type Miganie = { okresMs: number; opoznienieMs: number };
export type Warstwa = { kafel: number; predkosc: number; miganie: Miganie; gwiazdy: Gwiazda[] };

type Opis = { kafel: number; predkosc: number; ile: number; rozmiary: number[]; jasnosc: [number, number]; miganie: Miganie };

// Od najdalszej: mniejsze i ciemniejsze gwiazdy jadą wolniej (piksele CSS na sekundę). Kafel to całe piksele, więc
// po przejechaniu całego kafla warstwa wygląda dokładnie jak na początku i pętla nie skacze. Gęstość jak na makiecie
// (ok. 125 gwiazd na milion pikseli, czyli ok. 260 na ekranie 1920×1080). Jasność najwyżej połowa pełnego koloru:
// gwiazdy nie mogą konkurować z napisami.
// Migotanie jak w starych automatach: w każdej warstwie co MIGA_CO gwiazda co chwilę na moment twardo gaśnie
// (app/globals.css, @keyframes gwiazdy-miga), reszta świeci stale. Migające gwiazdy warstwy to osobna warstwa
// kompozytora na cały ekran, której pamięć rośnie z liczbą pikseli ekranu, więc w każdej warstwie miga tylko jedna
// grupa. Dwa rytmy rozdane między warstwy (dalsza i bliższa co 1,6 s, ale w innych miejscach cyklu, środkowa co 2,3 s),
// więc gwiazdy gasną przeważnie w różnych chwilach.
export const OPISY: Opis[] = [
  { kafel: 512, predkosc: 15, ile: 18, rozmiary: [2], jasnosc: [0.18, 0.3], miganie: { okresMs: 1600, opoznienieMs: 0 } },
  { kafel: 640, predkosc: 30, ile: 15, rozmiary: [2, 3], jasnosc: [0.25, 0.38], miganie: { okresMs: 2300, opoznienieMs: -700 } },
  { kafel: 768, predkosc: 60, ile: 12, rozmiary: [3, 4], jasnosc: [0.32, 0.45], miganie: { okresMs: 1600, opoznienieMs: -700 } },
];
export const MIGA_CO = 3;

// Głównie przygaszona biel, trochę czerwieni diod i żółci (kolory ze strony), jak na makiecie
const KOLORY: { rgb: [number, number, number]; udzial: number }[] = [
  { rgb: [244, 241, 232], udzial: 0.7 },
  { rgb: [255, 60, 40], udzial: 0.2 },
  { rgb: [255, 225, 77], udzial: 0.1 },
];

// Najmniejszy odstęp między gwiazdami jednej warstwy (z przejściem przez krawędź kafla), żeby nie zlewały się w kreski
const ODSTEP = 24;

export const ZIARNO = 2026;

function kolor(los: number, jasnosc: number) {
  let suma = 0;
  const k = KOLORY.find((c) => (suma += c.udzial) > los) ?? KOLORY[0];
  const [r, g, b] = k.rgb.map((c) => Math.round(c * jasnosc));
  return `rgb(${r},${g},${b})`;
}

// Odległość na kaflu, który się powtarza (gwiazda przy prawej krawędzi sąsiaduje z tą przy lewej)
function odleglosc(a: number, b: number, kafel: number) {
  const d = Math.abs(a - b);
  return Math.min(d, kafel - d);
}

export function warstwyGwiazd(ziarno = ZIARNO): Warstwa[] {
  let los = ziarno | 0;
  const nast = () => {
    const [x, n] = losuj(los);
    los = n;
    return x;
  };
  const warstwy = OPISY.map(({ kafel, predkosc, ile, rozmiary, jasnosc, miganie }) => {
    const gwiazdy: Gwiazda[] = [];
    for (let proba = 0; gwiazdy.length < ile && proba < ile * 50; proba++) {
      const rozmiar = rozmiary[Math.floor(nast() * rozmiary.length)];
      // Cała gwiazda w kaflu: na łączeniu kafli żadna nie jest ucięta
      const x = Math.floor(nast() * (kafel - rozmiar + 1));
      const y = Math.floor(nast() * (kafel - rozmiar + 1));
      const j = jasnosc[0] + nast() * (jasnosc[1] - jasnosc[0]);
      const k = kolor(nast(), j);
      if (gwiazdy.some((g) => Math.max(odleglosc(g.x, x, kafel), odleglosc(g.y, y, kafel)) < ODSTEP)) continue;
      gwiazdy.push({ x, y, rozmiar, kolor: k, miga: false });
    }
    return { kafel, predkosc, miganie, gwiazdy };
  });
  // Migające gwiazdy losowane dopiero po całym układzie, więc układ jest ten sam co bez migotania. Kolejność gwiazd
  // przetasowana i miga co MIGA_CO gwiazda z tej kolejności: dokładnie co trzecia, rozrzucone po kaflu.
  for (const w of warstwy) {
    const kolejnosc = w.gwiazdy.map((_, i) => i);
    for (let i = kolejnosc.length - 1; i > 0; i--) {
      const j = Math.floor(nast() * (i + 1));
      [kolejnosc[i], kolejnosc[j]] = [kolejnosc[j], kolejnosc[i]];
    }
    kolejnosc.forEach((g, i) => (w.gwiazdy[g].miga = i % MIGA_CO === 0));
  }
  return warstwy;
}

// Kafel z podanymi gwiazdami jako obrazek SVG (kwadraty bez wygładzania krawędzi), gotowy do background-image
function obraz(kafel: number, gwiazdy: Gwiazda[]) {
  const kwadraty = gwiazdy.map((g) => `<rect x="${g.x}" y="${g.y}" width="${g.rozmiar}" height="${g.rozmiar}" fill="${g.kolor}"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${kafel}" height="${kafel}" shape-rendering="crispEdges">${kwadraty}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// Obrazki warstwy: tło samej warstwy (gwiazdy świecące stale) i obrazek migających gwiazd (dziecko warstwy z animacją
// przezroczystości). Każda gwiazda dokładnie w jednym z nich: dodatkowe dziecko bez migotania też byłoby osobną
// warstwą kompozytora (nachodzi na migające), więc stałe gwiazdy są w tle warstwy.
export function obrazyWarstwy(w: Warstwa) {
  return { tlo: obraz(w.kafel, w.gwiazdy.filter((g) => !g.miga)), miga: obraz(w.kafel, w.gwiazdy.filter((g) => g.miga)) };
}

// Jedno okrążenie warstwy: o cały kafel w dół, po 1 pikselu co krokMs
export function ruchWarstwy(w: Warstwa) {
  const krokMs = 1000 / w.predkosc;
  return { kroki: w.kafel, krokMs, czasMs: w.kafel * krokMs };
}
