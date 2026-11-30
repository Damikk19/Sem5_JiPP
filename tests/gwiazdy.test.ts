import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DUZY_EKRAN } from "@/lib/atrakcja";
import { losuj } from "@/lib/demo";
import { ANIMACJA, type AnimacjaRuchu, FAZA_MS, KOREKTA_CO_MS, KOREKTA_PROG_MS, korygujFaze, MIGA_CO, OPISY, obrazyWarstwy, przesuniecieStartu, RUCH, ruchWarstwy, type Warstwa, warstwyGwiazd } from "@/lib/gwiazdy";

// Gwiazdy w tle (WF-23): stały układ, całe gwiazdy w kaflu, ruch po 1 px w rytmie klatek (także gdy zegar ekranu
// rozjeżdża się z zegarem animacji), pętla bez skoku, dalsze wolniej, migające grupy z ziarna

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
    expect(obrazyWarstwy(warstwyGwiazd()[0])).toEqual(obrazyWarstwy(warstwy[0]));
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

// Położenie warstwy (piksele w dół) w chwili t na osi czasu animacji, gdy animacja zaczęła się w chwili start,
// liczone tak jak przeglądarka liczy animację steps(kroki) o czasie czasMs z opóźnieniem -faza
function polozenie(w: Warstwa, t: number, start = 0, faza = FAZA_MS) {
  const { kroki, czasMs } = ruchWarstwy(w);
  return Math.floor(((((t - start + faza) % czasMs) + czasMs) % czasMs / czasMs) * kroki) * (w.kafel / kroki);
}

// Animacje ruchu trzech warstw jak w przeglądarce (start, stan, opóźnienie -faza), poprawiane tą samą funkcją co
// w app/gwiazdy.tsx
const animacjeRuchu = (faza = FAZA_MS): AnimacjaRuchu[] =>
  warstwy.map(() => ({ startTime: 0, playState: "running", effect: { getTiming: () => ({ delay: -faza }) } }));

// Ekran z własnym zegarem: klatka co okresMs (zegar ekranu nigdy nie chodzi równo z zegarem animacji), czas każdej
// klatki z szumem do ±szumMs (stałe pseudolosowe odchylenia, test zawsze liczy to samo). Z korektą strona co
// KOREKTA_CO_MS w klatce woła korygujFaze na animacjach wszystkich warstw, jak app/gwiazdy.tsx. Zdarzenie to klatka,
// w której rytm warstwy nie jest równy: skok o więcej niż 1 px albo przesunięcie po innej liczbie klatek niż n (n klatek
// ekranu na piksel; przy 1 klatce na piksel każdy skok inny niż 1 px), liczone także w klatce korekty. Zwraca zdarzenia
// każdej warstwy, liczbę korekt i to, czy korekta kiedyś ruszyła gwiazdy albo rozjechała warstwy.
function symuluj(okresMs: number, czasMs: number, { szumMs = 0.1, korekta = true, faza = FAZA_MS } = {}) {
  const animacje = animacjeRuchu(faza);
  const start = (j: number) => animacje[j].startTime as number;
  const n = warstwy.map((w) => Math.round(1000 / okresMs / w.predkosc));
  const zdarzen = warstwy.map(() => 0);
  const poprz: (number | null)[] = warstwy.map(() => null);
  const odOstatniego: (number | null)[] = warstwy.map(() => null);
  let los = 11;
  let korekt = 0;
  let korektaRuszyla = false;
  let rozjechane = false;
  let ostatniaKorekta = 0;
  for (let k = 0; k * okresMs < czasMs; k++) {
    const [x, nast] = losuj(los);
    los = nast;
    const t = k * okresMs + (x * 2 - 1) * szumMs;
    if (korekta && t - ostatniaKorekta >= KOREKTA_CO_MS) {
      ostatniaKorekta = t;
      const przed = warstwy.map((w, j) => polozenie(w, t, start(j), faza));
      if (korygujFaze(animacje, t) !== 0) korekt++;
      if (warstwy.some((w, j) => polozenie(w, t, start(j), faza) !== przed[j])) korektaRuszyla = true;
      if (new Set(animacje.map((a) => a.startTime)).size !== 1) rozjechane = true;
    }
    warstwy.forEach((w, j) => {
      const y = polozenie(w, t, start(j), faza);
      const p = poprz[j];
      if (p !== null) {
        const d = (((y - p) % w.kafel) + w.kafel) % w.kafel;
        if (odOstatniego[j] !== null) odOstatniego[j]!++;
        if (d > 1 || (n[j] === 1 && d === 0)) zdarzen[j]++;
        if (d === 1) {
          if (odOstatniego[j] !== null && odOstatniego[j] !== n[j]) zdarzen[j]++;
          odOstatniego[j] = 0;
        }
      }
      poprz[j] = y;
    });
  }
  return { zdarzen, korekt, korektaRuszyla, rozjechane };
}

// Ekrany z zegarem innym niż zegar animacji: 16,666 ms (headless Chrome), telewizor 59,94 Hz, zwykły ekran 60 Hz
// −50 ppm i 120 Hz (MacBook) +50 ppm
const EKRANY: [string, number][] = [
  ["16,666 ms", 16.666],
  ["59,94 Hz", 1000 / 59.94],
  ["60 Hz −50 ppm", (1000 / 60) * 1.00005],
  ["120 Hz +50 ppm", 1000 / 120 / 1.00005],
];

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

  it("przez 10 min przy zegarze ekranu innym niż zegar animacji każda warstwa jedzie po 1 px w równym rytmie", () => {
    for (const [, okres] of EKRANY) {
      const r = symuluj(okres, 600_000);
      expect(r.zdarzen).toEqual([0, 0, 0]);
      // Korekta była potrzebna, sama nigdy nie przesunęła gwiazd i nie rozjechała warstw
      expect(r.korekt).toBeGreaterThan(0);
      expect(r.korektaRuszyla).toBe(false);
      expect(r.rozjechane).toBe(false);
    }
  });

  it("bez korekty fazy ten sam rytm po kilku minutach się psuje (klatki trafiają w granice przesunięć)", () => {
    for (const [, okres] of EKRANY) expect(symuluj(okres, 600_000, { korekta: false }).zdarzen[2]).toBeGreaterThan(0);
  });

  it("bez przesunięcia fazy nawet ekran z idealnym zegarem daje skoki 0 i 2 px na zmianę", () => {
    const r60 = symuluj(1000 / 60, 10_000, { korekta: false, faza: 0 });
    const r120 = symuluj(1000 / 120, 10_000, { korekta: false, faza: 0 });
    expect(r60.zdarzen[2]).toBeGreaterThan(0);
    expect(r120.zdarzen[0]).toBeGreaterThan(0);
  });

  it("korygujFaze: faza wraca na 1000/240 ms, wszystkie jadące animacje o tyle samo, wstrzymane i bez startu bez zmian", () => {
    for (const cofniecie of [2, 3.9, -2, -3.9, 2 + 1000 / 120]) {
      const animacje = animacjeRuchu();
      animacje.forEach((a) => (a.startTime = 100 - cofniecie));
      const stoi: AnimacjaRuchu = { startTime: 100, playState: "paused", effect: { getTiming: () => ({ delay: -FAZA_MS }) } };
      const bez: AnimacjaRuchu = { startTime: null, playState: "running", effect: null };
      // Klatka w chwili 100 + wielokrotność 1000/60 ms: bez cofnięcia faza byłaby dokładnie FAZA_MS
      const czas = 100 + 37 * (1000 / 60);
      const p = korygujFaze([...animacje, stoi, bez], czas);
      // Przesunięcie to cofnięcie sprowadzone do ±pół klatki 120 Hz (2 + 1000/120 ms daje te same 2 ms)
      expect(p).toBeCloseTo(((((cofniecie + FAZA_MS) % (1000 / 120)) + 1000 / 120) % (1000 / 120)) - FAZA_MS, 9);
      for (const a of animacje) {
        expect(a.startTime).toBeCloseTo(100 - cofniecie + p, 9);
        expect(przesuniecieStartu(czas, a.startTime as number, -FAZA_MS)).toBe(0);
      }
      expect(stoi.startTime).toBe(100);
      expect(bez.startTime).toBe(null);
    }
    expect(korygujFaze(animacjeRuchu(), 37 * (1000 / 60))).toBe(0);
    expect(korygujFaze([], 1000)).toBe(0);
  });

  it("korekta: przesunięcie najwyżej o pół klatki 120 Hz, w progu 1 ms bez zmian", () => {
    for (let t = 0; t < 100; t += 0.37) {
      const p = przesuniecieStartu(t, 0, -FAZA_MS);
      expect(Math.abs(p)).toBeLessThanOrEqual(FAZA_MS + 1e-9);
      // Po przesunięciu faza wraca dokładnie na FAZA_MS
      expect(przesuniecieStartu(t, p, -FAZA_MS)).toBe(0);
    }
    expect(przesuniecieStartu(1000, 0, -FAZA_MS)).toBe(0);
    expect(przesuniecieStartu(1000 + KOREKTA_PROG_MS * 0.9, 0, -FAZA_MS)).toBe(0);
    expect(przesuniecieStartu(1000 + KOREKTA_PROG_MS * 1.1, 0, -FAZA_MS)).toBeCloseTo(KOREKTA_PROG_MS * 1.1, 9);
  });
});

describe("migotanie", () => {
  it("w każdej warstwie miga co trzecia gwiazda, reszta świeci stale", () => {
    expect(MIGA_CO).toBe(3);
    for (const w of warstwy) {
      const migajacych = w.gwiazdy.filter((g) => g.miga).length;
      expect(migajacych).toBe(Math.ceil(w.gwiazdy.length / MIGA_CO));
      expect(w.gwiazdy.length - migajacych).toBeGreaterThan(migajacych);
    }
  });

  it("migające gwiazdy z ziarna: te same przy każdym wywołaniu, inne przy innym ziarnie", () => {
    const migaja = (ws: Warstwa[]) => ws.map((w) => w.gwiazdy.map((g) => g.miga));
    expect(migaja(warstwyGwiazd())).toEqual(migaja(warstwy));
    expect(migaja(warstwyGwiazd(7))).not.toEqual(migaja(warstwy));
  });

  it("dwa rytmy rozdane między warstwy; warstwy z tym samym rytmem gasną w innych chwilach", () => {
    const okresy = [...new Set(warstwy.map((w) => w.miganie.okresMs))];
    expect(okresy).toHaveLength(2);
    expect(okresy[0] % okresy[1]).not.toBe(0);
    expect(okresy[1] % okresy[0]).not.toBe(0);
    for (const w of warstwy) {
      // Opóźnienie ujemne (start w środku cyklu, bez czekania), mniejsze niż okres
      expect(w.miganie.opoznienieMs).toBeLessThanOrEqual(0);
      expect(-w.miganie.opoznienieMs).toBeLessThan(w.miganie.okresMs);
    }
    // Zgaszenie trwa 14 % okresu (app/globals.css): przesunięcie cyklu o więcej, więc zgaszenia się nie nakładają
    for (const [i, a] of warstwy.entries())
      for (const b of warstwy.slice(i + 1)) {
        if (a.miganie.okresMs !== b.miganie.okresMs) continue;
        const P = a.miganie.okresMs;
        const d = (((a.miganie.opoznienieMs - b.miganie.opoznienieMs) % P) + P) % P;
        expect(Math.min(d, P - d)).toBeGreaterThan(0.14 * P);
      }
  });
});

describe("obrazek warstwy", () => {
  it("SVG z kwadratami bez wygładzania, jako adres data: (CSP pozwala na obrazki data:)", () => {
    const url = obrazyWarstwy(warstwy[0]).tlo;
    expect(url.startsWith('url("data:image/svg+xml,')).toBe(true);
    const svg = decodeURIComponent(url.slice('url("data:image/svg+xml,'.length, -2));
    expect(svg).toContain('shape-rendering="crispEdges"');
    expect(svg.match(/<rect /g)).toHaveLength(warstwy[0].gwiazdy.filter((g) => !g.miga).length);
    expect(svg).toContain(`width="${warstwy[0].kafel}" height="${warstwy[0].kafel}"`);
    // Cudzysłowy z SVG zakodowane, więc nie zamykają url("...") w stylu
    expect(url.slice('url("'.length, -2)).not.toContain('"');
  });

  it("tło warstwy i obrazek migający razem to cała warstwa: każda gwiazda dokładnie raz, migające tylko w migającym", () => {
    // Kwadraty z obrazka jako [x, y, rozmiar, kolor]
    const kwadraty = (url: string) =>
      [...decodeURIComponent(url.slice('url("data:image/svg+xml,'.length, -2)).matchAll(/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="\3" fill="(rgb\([\d,]+\))"\/>/g)].map((m) =>
        [Number(m[1]), Number(m[2]), Number(m[3]), m[4]].join(" "),
      );
    const opis = (g: Warstwa["gwiazdy"][number]) => [g.x, g.y, g.rozmiar, g.kolor].join(" ");
    for (const w of warstwy) {
      const { tlo, miga } = obrazyWarstwy(w);
      const wTle = kwadraty(tlo);
      const migajace = kwadraty(miga);
      expect([...wTle, ...migajace].sort()).toEqual(w.gwiazdy.map(opis).sort());
      expect(new Set([...wTle, ...migajace]).size).toBe(w.gwiazdy.length);
      expect(migajace.sort()).toEqual(w.gwiazdy.filter((g) => g.miga).map(opis).sort());
      expect(wTle.sort()).toEqual(w.gwiazdy.filter((g) => !g.miga).map(opis).sort());
      expect(migajace.length).toBeGreaterThan(0);
    }
  });

  it("korekta fazy tylko gdy gwiazdy jadą i są widoczne: RUCH wyklucza każdy warunek, przy którym CSS je chowa", () => {
    const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
    const chowa = otoczenie(css, /^display\s*:\s*none$/).filter((b) => /(^|[\s,])\.gwiazdy(\s*,|$)/.test(b.at(-1) ?? ""));
    expect(chowa.length).toBeGreaterThan(0);
    for (const bloki of chowa) {
      const warunki = bloki[0].replace(/^@media\s*/, "").split(/\s*,\s*/);
      expect(warunki.length).toBeGreaterThan(0);
      for (const w of warunki) expect(RUCH).toContain(`(not ${w})`);
    }
    expect(RUCH.startsWith(`${ANIMACJA} and `)).toBe(true);
  });

  it("ruch i migotanie gwiazd tylko na dużym ekranie (ten sam warunek co tryb TV) i bez ograniczonego ruchu", () => {
    const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
    const gdzie = otoczenie(css, /^animation(-name)?\s*:.*\bgwiazdy(-miga)?\b/);
    expect(gdzie.length).toBeGreaterThan(0);
    for (const bloki of gdzie) expect(bloki[0]).toBe(`@media ${ANIMACJA}`);
    expect(ANIMACJA).toBe(`${DUZY_EKRAN} and (prefers-reduced-motion: no-preference)`);
    // Obie animacje są w tym bloku (ruch warstw i migotanie)
    expect(new Set(gdzie.map((b) => b.at(-1)))).toEqual(new Set([".gwiazdy-warstwa", ".gwiazdy-miga"]));
  });
});
