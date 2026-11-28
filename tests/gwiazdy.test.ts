import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DUZY_EKRAN } from "@/lib/atrakcja";
import { OPISY, obrazWarstwy, ruchWarstwy, TAKT_MS, warstwyGwiazd } from "@/lib/gwiazdy";

// Gwiazdy w tle (WF-23): stały układ, całe gwiazdy w kaflu, pętla bez skoku, dalsze wolniej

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

describe("ruch warstw", () => {
  it("okrążenie to cały kafel w całych krokach, więc koniec pętli wygląda jak początek", () => {
    for (const w of warstwy) {
      const { kroki, czasMs } = ruchWarstwy(w);
      expect(Number.isInteger(kroki)).toBe(true);
      expect(kroki * w.krok).toBe(w.kafel);
      expect(czasMs).toBe(kroki * TAKT_MS);
    }
  });

  it("wszystkie warstwy skaczą w tym samym takcie, dalsze wolniej (paralaksa), powoli", () => {
    const predkosci = warstwy.map((w) => ruchWarstwy(w).pikseleNaSekunde);
    expect(predkosci[0]).toBeLessThan(predkosci[1]);
    expect(predkosci[1]).toBeLessThan(predkosci[2]);
    // Najszybsza warstwa przejeżdża ekran 1080 px w więcej niż pół minuty
    expect(1080 / predkosci[2]).toBeGreaterThan(30);
    for (const w of warstwy) expect(ruchWarstwy(w).czasMs / ruchWarstwy(w).kroki).toBe(TAKT_MS);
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

  it("animacja gwiazd tylko na dużym ekranie (ten sam warunek co tryb TV) i bez ograniczonego ruchu", () => {
    const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
    const gdzie = otoczenie(css, /^animation(-name)?\s*:.*\bgwiazdy\b/);
    expect(gdzie.length).toBeGreaterThan(0);
    for (const bloki of gdzie) expect(bloki[0]).toBe(`@media ${DUZY_EKRAN} and (prefers-reduced-motion: no-preference)`);
  });
});
