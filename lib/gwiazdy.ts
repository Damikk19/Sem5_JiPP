// Gwiazdy w tle strony rankingu: trzy warstwy pikselowych kwadratów, które na dużym ekranie jadą powoli w dół,
// dalsze wolniej od bliższych (paralaksa). Każda warstwa to kafel powtarzany na całym ekranie. Układ pochodzi
// z generatora z ziarnem, więc serwer i przeglądarka rysują to samo, a strona wygląda tak samo przy każdym wejściu.
import { losuj } from "./demo";

// Wszystkie warstwy przesuwają się w tej samej chwili, co 125 ms, każda o swój krok w pikselach:
// ekran zmienia się najwyżej 8 razy na sekundę, a gwiazdy stoją zawsze na całych pikselach CSS (przy skali ekranu 1 i 2
// także na całych pikselach ekranu, więc są ostre)
export const TAKT_MS = 125;

export type Gwiazda = { x: number; y: number; rozmiar: number; kolor: string };
export type Warstwa = { kafel: number; krok: number; gwiazdy: Gwiazda[] };

type Opis = { kafel: number; krok: number; ile: number; rozmiary: number[]; jasnosc: [number, number] };

// Od najdalszej: mniejsze i ciemniejsze gwiazdy jadą wolniej. Kafel to wielokrotność kroku, więc po przejechaniu
// całego kafla warstwa wygląda dokładnie jak na początku i pętla nie skacze. Gęstość jak na makiecie
// (ok. 125 gwiazd na milion pikseli, czyli ok. 260 na ekranie 1920×1080). Jasność najwyżej połowa pełnego koloru:
// gwiazdy nie mogą konkurować z napisami.
export const OPISY: Opis[] = [
  { kafel: 512, krok: 1, ile: 18, rozmiary: [2], jasnosc: [0.18, 0.3] },
  { kafel: 640, krok: 2, ile: 15, rozmiary: [2, 3], jasnosc: [0.25, 0.38] },
  { kafel: 768, krok: 3, ile: 12, rozmiary: [3, 4], jasnosc: [0.32, 0.45] },
];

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
  return OPISY.map(({ kafel, krok, ile, rozmiary, jasnosc }) => {
    const gwiazdy: Gwiazda[] = [];
    for (let proba = 0; gwiazdy.length < ile && proba < ile * 50; proba++) {
      const rozmiar = rozmiary[Math.floor(nast() * rozmiary.length)];
      // Cała gwiazda w kaflu: na łączeniu kafli żadna nie jest ucięta
      const x = Math.floor(nast() * (kafel - rozmiar + 1));
      const y = Math.floor(nast() * (kafel - rozmiar + 1));
      const j = jasnosc[0] + nast() * (jasnosc[1] - jasnosc[0]);
      const k = kolor(nast(), j);
      if (gwiazdy.some((g) => Math.max(odleglosc(g.x, x, kafel), odleglosc(g.y, y, kafel)) < ODSTEP)) continue;
      gwiazdy.push({ x, y, rozmiar, kolor: k });
    }
    return { kafel, krok, gwiazdy };
  });
}

// Kafel warstwy jako obrazek SVG (kwadraty bez wygładzania krawędzi), gotowy do background-image
export function obrazWarstwy(w: Warstwa) {
  const kwadraty = w.gwiazdy.map((g) => `<rect x="${g.x}" y="${g.y}" width="${g.rozmiar}" height="${g.rozmiar}" fill="${g.kolor}"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w.kafel}" height="${w.kafel}" shape-rendering="crispEdges">${kwadraty}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

// Jedno okrążenie warstwy: o cały kafel w dół, krok po kroku co TAKT_MS
export function ruchWarstwy(w: Warstwa) {
  const kroki = w.kafel / w.krok;
  return { kroki, czasMs: kroki * TAKT_MS, pikseleNaSekunde: (w.krok * 1000) / TAKT_MS };
}
