import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DUZY_EKRAN } from "@/lib/atrakcja";
import { losuj } from "@/lib/demo";
import { FAZA_MS, GRUPY, MIGANIE, OPISY, obrazWarstwy, ruchWarstwy, type Warstwa, warstwyGwiazd } from "@/lib/gwiazdy";

// Gwiazdy w tle (WF-23): stały układ, całe gwiazdy w kaflu, ruch po 1 px w rytmie klatek, pętla bez skoku,
// dalsze wolniej, migające grupy z ziarna

// Nagłówki bloków (@media, selektor), w których stoi każda deklaracja CSS pasująca do wzorca
function otoczenie(css: string, wzor: RegExp) {
  const bez = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const stos: string[] = [];
  const wyniki: string[][] = [];
  let od = 0;
  const deklaracja = (do_: number) => {
    if (wzor.test(bez.slice(od, do_).trim())) wyniki.push([...stos]);
  };
  for (let i = 0; i < bez.length; i++) {
    if (bez[i] === "{") {
      stos.push(bez.slice(od, i).trim());
      od = i + 1;
    } else if (bez[i] === ";" || bez[i] === "}") {
      deklaracja(i);
      if (bez[i] === "}") stos.pop();
      od = i + 1;
    }
  }
  return wyniki;
}
const warstwy = warstwyGwiazd();
const jasnosc = (kolor: string) => Math.max(...kolor.match(/\d+/g)!.map(Number)) / 255;

describe("układ gwiazd", () => {
  it("ten sam przy każdym wywołaniu (serwer i przeglądarka rysują to samo)", () => {
    expect(warstwyGwiazd()).toEqual(warstwy);
    expect(obrazWarstwy(warstwyGwiazd()[0])).toBe(obrazWarstwy(warstwy[0]));
  });

  it("inne ziarno daje inny układ", () => {
    expect(warstwyGwiazd(7)[0].gwiazdy).not.toEqual(warstwy[0].gwiazdy);
  });

  it("trzy warstwy, w każdej tyle gwiazd, ile w opisie", () => {
    expect(warstwy).toHaveLength(3);
    warstwy.forEach((w, i) => expect(w.gwiazdy).toHaveLength(OPISY[i].ile));
  });

  it("każda gwiazda w całości w kaflu, na całych pikselach, 2–4 px", () => {
    for (const w of warstwy) {
      for (const g of w.gwiazdy) {
        expect(Number.isInteger(g.x) && Number.isInteger(g.y)).toBe(true);
        expect(g.x).toBeGreaterThanOrEqual(0);
        expect(g.y).toBeGreaterThanOrEqual(0);
        expect(g.x + g.rozmiar).toBeLessThanOrEqual(w.kafel);
        expect(g.y + g.rozmiar).toBeLessThanOrEqual(w.kafel);
        expect(g.rozmiar).toBeGreaterThanOrEqual(2);
        expect(g.rozmiar).toBeLessThanOrEqual(4);
      }
    }
  });

  it("gwiazdy jednej warstwy się nie stykają (także przez krawędź kafla)", () => {
    for (const w of warstwy) {
      const d = (a: number, b: number) => Math.min(Math.abs(a - b), w.kafel - Math.abs(a - b));
      for (const [i, a] of w.gwiazdy.entries()) {
        for (const b of w.gwiazdy.slice(i + 1)) expect(Math.max(d(a.x, b.x), d(a.y, b.y))).toBeGreaterThanOrEqual(8);
      }
    }
  });

  it("przygaszone (najwyżej połowa jasności), dalsze ciemniejsze od bliższych", () => {
    const srednia = warstwy.map((w) => w.gwiazdy.reduce((s, g) => s + jasnosc(g.kolor), 0) / w.gwiazdy.length);
    for (const w of warstwy) for (const g of w.gwiazdy) expect(jasnosc(g.kolor)).toBeLessThanOrEqual(0.5);
    expect(srednia[0]).toBeLessThan(srednia[1]);
    expect(srednia[1]).toBeLessThan(srednia[2]);
  });

  it("głównie biel, trochę czerwieni i żółci", () => {
    const wszystkie = warstwy.flatMap((w) => w.gwiazdy);
    const odcien = (k: string) => {
      const [r, g, b] = k.match(/\d+/g)!.map(Number);
      if (g < r * 0.4) return "czerwien";
      if (b < r * 0.5) return "zolc";
      return "biel";
    };
    const ile = (o: string) => wszystkie.filter((g) => odcien(g.kolor) === o).length;
    expect(ile("biel")).toBeGreaterThan(wszystkie.length / 2);
    expect(ile("czerwien")).toBeGreaterThan(0);
    expect(ile("zolc")).toBeGreaterThan(0);
    expect(ile("biel") + ile("czerwien") + ile("zolc")).toBe(wszystkie.length);
  });

  it("gęstość jak na makiecie: ok. 260 gwiazd na ekranie 1920×1080", () => {
    const naEkranie = warstwy.reduce((s, w) => s + (w.gwiazdy.length * 1920 * 1080) / (w.kafel * w.kafel), 0);
    expect(naEkranie).toBeGreaterThan(200);
    expect(naEkranie).toBeLessThan(320);
  });
});

// Położenie warstwy (piksele w dół) w chwili klatki t (ms od startu animacji), liczone tak jak przeglądarka liczy
// animację steps(kroki) o czasie czasMs zaczętą z opóźnieniem -faza
function polozenie(w: Warstwa, t: number, faza = FAZA_MS) {
  const { kroki, czasMs } = ruchWarstwy(w);
  return Math.floor((((t + faza) % czasMs) / czasMs) * kroki) * (w.kafel / kroki);
}

// Przesunięcia między kolejnymi klatkami odświeżania hz przez ms: każda klatka przychodzi do ±drganie ms
// od swojej równej chwili (stałe pseudolosowe odchylenia, więc test zawsze liczy to samo)
function skoki(w: Warstwa, hz: number, ms: number, drganie: number, faza = FAZA_MS) {
  let los = 7;
  const t = Array.from({ length: Math.floor((ms * hz) / 1000) }, (_, k) => {
    const [x, n] = losuj(los);
    los = n;
    return (k * 1000) / hz + (x * 2 - 1) * drganie;
  });
  const y = t.map((tk) => polozenie(w, Math.max(0, tk), faza));
  return y.slice(1).map((v, k) => (((v - y[k]) % w.kafel) + w.kafel) % w.kafel);
}

// Co ile klatek warstwa przesuwa się o piksel (odstępy między kolejnymi przesunięciami)
function odstepy(d: number[]) {
  const ruchy = d.flatMap((v, k) => (v > 0 ? [k] : []));
  return new Set(ruchy.slice(1).map((k, i) => k - ruchy[i]));
}

describe("ruch warstw", () => {
  it("okrążenie to cały kafel po 1 pikselu, więc koniec pętli wygląda jak początek", () => {
    for (const w of warstwy) {
      const { kroki, czasMs } = ruchWarstwy(w);
      expect(kroki).toBe(w.kafel);
      expect((czasMs * w.predkosc) / 1000).toBeCloseTo(w.kafel, 9);
      // Ostatnia klatka okrążenia stoi piksel przed początkiem kolejnego (kafel się powtarza)
      expect(polozenie(w, czasMs - FAZA_MS - 1)).toBe(w.kafel - 1);
      expect(polozenie(w, czasMs - FAZA_MS + 1)).toBe(0);
    }
  });

  it("15, 30 i 60 px/s: dalsze wolniej (paralaksa), piksel co 4, 2 i 1 klatkę przy 60 Hz", () => {
    expect(warstwy.map((w) => w.predkosc)).toEqual([15, 30, 60]);
    expect(warstwy.map((w) => 60 / w.predkosc)).toEqual([4, 2, 1]);
  });

  it("przy 60 i 120 Hz każda warstwa jedzie po 1 px w równym rytmie, także przy nierównych klatkach (±1 ms)", () => {
    for (const hz of [60, 120]) {
      for (const w of warstwy) {
        const d = skoki(w, hz, 40_000, 1);
        expect(new Set(d)).toEqual(new Set([0, 1].slice(hz / w.predkosc === 1 ? 1 : 0)));
        // Zawsze tyle samo klatek między przesunięciami: 4/2/1 przy 60 Hz, 8/4/2 przy 120 Hz
        expect(odstepy(d)).toEqual(new Set([hz / w.predkosc]));
        // Prędkość: piksele na sekundę
        expect(d.reduce((s, v) => s + v, 0) / ((d.length / hz) * w.predkosc)).toBeCloseTo(1, 2);
      }
    }
  });

  it("bez przesunięcia fazy te same nierówne klatki dają skoki o 0 i 2 px", () => {
    const bliska = warstwy[2];
    expect(new Set(skoki(bliska, 60, 10_000, 1, 0))).toEqual(new Set([0, 1, 2]));
    expect(odstepy(skoki(warstwy[0], 120, 10_000, 1, 0)).size).toBeGreaterThan(1);
  });
});

describe("migotanie", () => {
  it("w każdej warstwie trzy grupy, równe (najwyżej o jedną gwiazdę różnicy); grupa 0 nie miga", () => {
    expect(GRUPY).toBe(3);
    expect(MIGANIE).toHaveLength(GRUPY - 1);
    for (const w of warstwy) {
      const ile = Array.from({ length: GRUPY }, (_, g) => w.gwiazdy.filter((x) => x.grupa === g).length);
      expect(ile.reduce((a, b) => a + b, 0)).toBe(w.gwiazdy.length);
      expect(Math.max(...ile) - Math.min(...ile)).toBeLessThanOrEqual(1);
      expect(Math.min(...ile)).toBeGreaterThan(0);
    }
  });

  it("podział na grupy z ziarna: ten sam przy każdym wywołaniu, inny przy innym ziarnie", () => {
    const grupy = (ws: Warstwa[]) => ws.map((w) => w.gwiazdy.map((g) => g.grupa));
    expect(grupy(warstwyGwiazd())).toEqual(grupy(warstwy));
    // Ten sam układ z innym podziałem: ziarno, które daje inne gwiazdy, daje też inne grupy
    expect(grupy(warstwyGwiazd(7))).not.toEqual(grupy(warstwy));
  });

  it("grupy gasną w różnych rytmach: różne okresy, nie wielokrotność, druga zaczyna w innym miejscu cyklu", () => {
    const [a, b] = MIGANIE;
    expect(a.okresMs).not.toBe(b.okresMs);
    expect(b.okresMs % a.okresMs).not.toBe(0);
    expect(a.okresMs % b.okresMs).not.toBe(0);
    expect(a.opoznienieMs).not.toBe(b.opoznienieMs);
    for (const m of MIGANIE) {
      // Opóźnienie ujemne (start w środku cyklu, bez czekania), mniejsze niż okres
      expect(m.opoznienieMs).toBeLessThanOrEqual(0);
      expect(-m.opoznienieMs).toBeLessThan(m.okresMs);
    }
  });
});

describe("obrazek warstwy", () => {
  it("SVG z kwadratami bez wygładzania, jako adres data: (CSP pozwala na obrazki data:)", () => {
    const url = obrazWarstwy(warstwy[0]);
    expect(url.startsWith('url("data:image/svg+xml,')).toBe(true);
    const svg = decodeURIComponent(url.slice('url("data:image/svg+xml,'.length, -2));
    expect(svg).toContain('shape-rendering="crispEdges"');
    expect(svg.match(/<rect /g)).toHaveLength(warstwy[0].gwiazdy.length);
    expect(svg).toContain(`width="${warstwy[0].kafel}" height="${warstwy[0].kafel}"`);
    // Cudzysłowy z SVG zakodowane, więc nie zamykają url("...") w stylu
    expect(url.slice('url("'.length, -2)).not.toContain('"');
  });

  it("obrazki grup razem to cała warstwa: każda gwiazda w dokładnie jednym, w tym samym miejscu i kolorze", () => {
    const kwadraty = (url: string) => decodeURIComponent(url.slice('url("data:image/svg+xml,'.length, -2)).match(/<rect [^>]*\/>/g) ?? [];
    for (const w of warstwy) {
      const grupy = Array.from({ length: GRUPY }, (_, g) => kwadraty(obrazWarstwy(w, g)));
      grupy.forEach((k, g) => expect(k).toHaveLength(w.gwiazdy.filter((x) => x.grupa === g).length));
      expect(grupy.flat().sort()).toEqual([...kwadraty(obrazWarstwy(w))].sort());
    }
  });

  it("ruch i migotanie gwiazd tylko na dużym ekranie (ten sam warunek co tryb TV) i bez ograniczonego ruchu", () => {
    const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
    const gdzie = otoczenie(css, /^animation(-name)?\s*:.*\bgwiazdy(-miga)?\b/);
    expect(gdzie.length).toBeGreaterThan(0);
    for (const bloki of gdzie) expect(bloki[0]).toBe(`@media ${DUZY_EKRAN} and (prefers-reduced-motion: no-preference)`);
    // Obie animacje są w tym bloku (ruch warstw i migotanie grup)
    expect(new Set(gdzie.map((b) => b.at(-1)))).toEqual(new Set([".gwiazdy-warstwa", ".gwiazdy-miga"]));
  });
});
