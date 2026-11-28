import { describe, expect, it } from "vitest";
import {
  celBota,
  DEMO_MS,
  dlugoscDema,
  JASNOSC,
  JASNOSC_STATKU,
  KROK_MS,
  koniecPartii,
  krok,
  losuj,
  nowaGra,
  obraz,
  poziom,
  przewin,
  ROZMIAR,
  ziarnoRundy,
  type Demo,
  type Kosc,
} from "@/lib/demo";

// Demo gry na ekranie pokazowym (WF-19): zasady jak w microbit/main.ts, gra bot, jedna partia na rundę
const LIMIT_KROKOW = DEMO_MS / KROK_MS;
const RUND = 500;

// Kolejne stany partii od nowej gry, najwyżej do limitu czasu demo
function przebieg(ziarno: number, kroki = LIMIT_KROKOW) {
  const stany: Demo[] = [nowaGra(ziarno)];
  for (let i = 0; i < kroki; i++) stany.push(krok(stany[stany.length - 1]));
  return stany;
}

// Rundy pokazu 1..n z ziarnami takimi jak na stronie
const rundy = (n: number) => Array.from({ length: n }, (_, i) => przebieg(ziarnoRundy(i + 1)));

const kosc = (x: number, y: number, inne: Partial<Kosc> = {}): Kosc => ({
  x,
  y,
  ddr5: false,
  uszkodzona: false,
  przeoczona: false,
  ...inne,
});

// Ile razy w przebiegu stało się coś między kolejnymi stanami
function zlicz(stany: Demo[], co: (przed: Demo, po: Demo) => boolean) {
  let n = 0;
  for (let i = 1; i < stany.length; i++) if (co(stany[i - 1], stany[i])) n++;
  return n;
}
const uszkodzona = (s: Demo) => s.kosci.filter((k) => k.uszkodzona).length;

describe("generator liczb losowych", () => {
  it("to samo ziarno daje te same liczby z [0, 1)", () => {
    let a = 42;
    let b = 42;
    for (let i = 0; i < 100; i++) {
      const [x, na] = losuj(a);
      const [y, nb] = losuj(b);
      expect(x).toBe(y);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      a = na;
      b = nb;
    }
  });
});

describe("symulacja demo", () => {
  it("jest deterministyczna: to samo ziarno daje ten sam przebieg, inne ziarno inny", () => {
    const a = przebieg(7).map(obraz);
    const b = przebieg(7).map(obraz);
    const c = przebieg(8).map(obraz);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it("nie zmienia stanu, który dostaje", () => {
    const s = przewin(nowaGra(3), 50);
    const kopia = structuredClone(s);
    krok(s);
    expect(s).toEqual(kopia);
  });

  it("nowa partia: 3 życia, statek na środku, pusty ekran, wynik 0", () => {
    const s = nowaGra(ziarnoRundy(1));
    expect([s.zycia, s.statek, s.wynik, s.kosci.length, s.pocisk]).toEqual([3, 2, 0, 0, null]);
    expect(koniecPartii(s)).toBe(false);
  });

  it("statek jest zawsze w dolnym rzędzie, a kości i pocisk nigdy", () => {
    for (const stany of rundy(20)) {
      for (const s of stany) {
        expect(s.statek).toBeGreaterThanOrEqual(0);
        expect(s.statek).toBeLessThan(ROZMIAR);
        for (const k of s.kosci) expect(k.y).toBeLessThan(ROZMIAR - 1);
        if (s.pocisk) expect(s.pocisk.y).toBeLessThan(ROZMIAR - 1);
        if (s.blysk > 0 || s.zycia === 0) continue;
        const dol = obraz(s).slice((ROZMIAR - 1) * ROZMIAR);
        expect(dol.filter((j) => j > 0)).toHaveLength(1);
        expect(dol[s.statek]).toBe(JASNOSC_STATKU[s.zycia]);
      }
    }
  });

  it("najwyżej jeden pocisk: nowy pojawia się tylko, gdy poprzedniego już nie ma", () => {
    let strzalow = 0;
    for (const stany of rundy(20)) {
      for (let i = 1; i < stany.length; i++) {
        const [przed, po] = [stany[i - 1], stany[i]];
        // nad dolnym rzędem: statek z pełnymi życiami świeci tak samo jak pocisk
        const pociskow = obraz(po)
          .slice(0, (ROZMIAR - 1) * ROZMIAR)
          .filter((j) => j === JASNOSC.pocisk).length;
        if (po.blysk === 0) expect(pociskow).toBeLessThanOrEqual(1);
        // pocisk tuż nad statkiem to nowy strzał (w trakcie błysku i po końcu partii wszystko stoi)
        if (przed.blysk === 0 && !koniecPartii(przed) && po.pocisk && po.pocisk.y === ROZMIAR - 2) {
          expect(przed.pocisk).toBeNull();
          strzalow++;
        }
      }
    }
    expect(strzalow).toBeGreaterThan(50);
  });

  it("bot trafia: zestrzelone kości dają punkty (DDR4 1 pkt, DDR5 3 pkt)", () => {
    const przyrosty = new Set<number>();
    for (const stany of rundy(50)) {
      for (let i = 1; i < stany.length; i++) {
        if (stany[i].wynik > stany[i - 1].wynik) przyrosty.add(stany[i].wynik - stany[i - 1].wynik);
      }
    }
    expect([...przyrosty].sort()).toEqual([1, 3]);
  });

  it("kość na dole zabiera życie: ekran błyska, a statek przygasa", () => {
    const stracil = (stany: Demo[]) => stany.findIndex((s, i) => i > 0 && s.zycia < stany[i - 1].zycia);
    const stany = rundy(20).find((r) => stracil(r) > 0)!;
    const strata = stracil(stany);
    expect(strata).toBeGreaterThan(0);
    expect(stany[strata].blysk).toBeGreaterThan(0);
    expect(obraz(stany[strata]).every((j) => j === JASNOSC.blysk)).toBe(true);
    const po = stany.slice(strata).find((s) => s.blysk === 0)!;
    expect(obraz(po)[(ROZMIAR - 1) * ROZMIAR + po.statek]).toBe(JASNOSC_STATKU[2]);
  });

  it("DDR5 po pierwszym trafieniu tylko przygasa, po drugim znika", () => {
    const s: Demo = {
      ...nowaGra(1),
      statek: 2,
      kosci: [kosc(2, 1, { ddr5: true })],
      pocisk: { x: 2, y: 2 },
      doSpadania: 10_000,
      doPojawienia: 10_000,
      czeka: 10,
    };
    const po = krok(s);
    expect(po.pocisk).toBeNull();
    expect(po.kosci).toEqual([kosc(2, 1, { ddr5: true, uszkodzona: true })]);
    expect(po.wynik).toBe(0);
    const drugi = krok({ ...po, pocisk: { x: 2, y: 2 } });
    expect(drugi.kosci).toEqual([]);
    expect(drugi.wynik).toBe(3);
    expect(drugi.tempoSpadania).toBeLessThan(s.tempoSpadania);
  });
});

describe("koniec partii", () => {
  // Ostatnie życie, kość tuż nad dolnym rzędem z daleka od statku, bot zajęty
  const ostatnie: Demo = {
    ...nowaGra(1),
    zycia: 1,
    statek: 0,
    kosci: [kosc(4, ROZMIAR - 2)],
    wynik: 17,
    doSpadania: 100,
    doPojawienia: 10_000,
    czeka: 10,
  };

  it("po stracie ostatniego życia ekran błyska, a po błysku partia się kończy", () => {
    const po = krok(ostatnie);
    expect(po.zycia).toBe(0);
    expect(po.blysk).toBeGreaterThan(0);
    expect(koniecPartii(po)).toBe(false);
    const przedKoncem = przewin(po, po.blysk - 1);
    expect(koniecPartii(przedKoncem)).toBe(false);
    expect(obraz(przedKoncem).every((j) => j === JASNOSC.blysk)).toBe(true);
    const koniec = krok(przedKoncem);
    expect(koniecPartii(koniec)).toBe(true);
    expect(koniec.wynik).toBe(17);
  });

  it("skończona partia stoi: nic się nie zmienia i nie zaczyna od nowa", () => {
    const koniec = przewin(ostatnie, 10);
    expect(koniecPartii(koniec)).toBe(true);
    expect(krok(koniec)).toEqual(koniec);
    expect(przewin(koniec, 500)).toEqual(koniec);
    // statku już nie widać
    expect(obraz(koniec).slice((ROZMIAR - 1) * ROZMIAR).every((j) => j === 0)).toBe(true);
  });

  it("dopóki bot ma życie albo trwa błysk, partia trwa", () => {
    expect(koniecPartii({ ...ostatnie, zycia: 1, blysk: 0 })).toBe(false);
    expect(koniecPartii({ ...ostatnie, zycia: 0, blysk: 1 })).toBe(false);
    expect(koniecPartii({ ...ostatnie, zycia: 0, blysk: 0 })).toBe(true);
  });

  it("każda skończona partia to dokładnie trzy stracone życia", () => {
    let skonczonych = 0;
    for (const stany of rundy(100)) {
      const ostatni = stany[stany.length - 1];
      if (!koniecPartii(ostatni)) continue;
      skonczonych++;
      expect(zlicz(stany, (a, b) => b.zycia < a.zycia)).toBe(3);
    }
    expect(skonczonych).toBeGreaterThan(0);
  });
});

describe("rundy pokazu i limit czasu", () => {
  it("każda runda ma własne ziarno, więc inną partię", () => {
    const ziarna = Array.from({ length: 1_000 }, (_, i) => ziarnoRundy(i + 1));
    expect(new Set(ziarna).size).toBe(ziarna.length);
    const [a, b] = rundy(2).map((stany) => stany.map(obraz));
    expect(a).not.toEqual(b);
  });

  it("długość rundy: do końca partii (kroki po 100 ms), najwyżej limit czasu demo", () => {
    let przegranych = 0;
    let doLimitu = 0;
    for (let seria = 1; seria <= 60; seria++) {
      const stany = przebieg(ziarnoRundy(seria));
      const koniec = stany.findIndex(koniecPartii);
      const dlugosc = dlugoscDema(ziarnoRundy(seria));
      if (koniec >= 0) {
        expect(dlugosc).toBe(koniec * KROK_MS);
        expect(dlugosc).toBeLessThan(DEMO_MS);
        przegranych++;
      } else {
        expect(dlugosc).toBe(DEMO_MS);
        doLimitu++;
      }
    }
    // obie drogi końca demo występują naprawdę
    expect(przegranych).toBeGreaterThan(0);
    expect(doLimitu).toBeGreaterThan(0);
  });
});

describe("bot", () => {
  it("celuje w najniższą kość, przy remisie w najbliższą statku", () => {
    expect(celBota([kosc(0, 1), kosc(4, 3), kosc(2, 2)], 0)).toEqual(kosc(4, 3));
    expect(celBota([kosc(0, 2), kosc(3, 2)], 4)).toEqual(kosc(3, 2));
    expect(celBota([], 2)).toBeNull();
  });

  // Bot gotowy do ruchu, jedna kość w kolumnie 4, statek w 0, nic nie spada ani się nie pojawia
  const jedna = (przeoczona: boolean): Demo => ({
    ...nowaGra(1),
    statek: 0,
    kosci: [kosc(4, 1, { przeoczona })],
    doSpadania: 10_000,
    doPojawienia: 10_000,
  });

  it("w przeoczoną kość nie celuje, w zauważoną tak", () => {
    expect(krok(jedna(false)).statek).toBe(1);
    expect(przewin(jedna(true), 30).statek).toBe(0);
  });

  it("przy wyniku 0 widzi każdą nową kość, przy wysokim wyniku części nie widzi, ale nie wszystkich", () => {
    // Nowa kość pojawia się w tym kroku: bot czeka, nic nie spada
    const nowe = (wynik: number) =>
      Array.from({ length: 400 }, (_, i) => krok({ ...nowaGra(i + 1), wynik, czeka: 5, doPojawienia: 100 }).kosci[0]);
    expect(nowe(0).every((k) => !k.przeoczona)).toBe(true);
    const przeoczone = nowe(50).filter((k) => k.przeoczona).length / 400;
    expect(przeoczone).toBeGreaterThan(0.3);
    expect(przeoczone).toBeLessThan(0.8);
  });
});

// Strojenie bota: rundy na prawdziwych ziarnach ze strony
describe(`strojenie: ${RUND} rund demo`, () => {
  const wszystkie = rundy(RUND);
  const dlugosci = wszystkie.map((stany) => {
    const koniec = stany.findIndex(koniecPartii);
    return koniec >= 0 ? koniec * KROK_MS : DEMO_MS;
  });

  it("mediana długości 12–20 s, co najmniej 40% rund kończy przegrana przed limitem", () => {
    const posortowane = [...dlugosci].sort((a, b) => a - b);
    const mediana = (posortowane[RUND / 2 - 1] + posortowane[RUND / 2]) / 2;
    expect(mediana).toBeGreaterThanOrEqual(12_000);
    expect(mediana).toBeLessThanOrEqual(20_000);
    expect(dlugosci.filter((d) => d < DEMO_MS).length / RUND).toBeGreaterThanOrEqual(0.4);
  });

  it("runda wygląda jak gra: strzały i trafienia w każdej, DDR5 w części, utrata życia z błyskiem", () => {
    const strzaly = wszystkie.map((stany) => zlicz(stany, (a, b) => b.pocisk !== null && b.pocisk.y === ROZMIAR - 2 && a.pocisk === null));
    const trafione = wszystkie.map((stany) => zlicz(stany, (a, b) => b.wynik > a.wynik));
    const zDdr5 = wszystkie.filter((stany) => zlicz(stany, (a, b) => uszkodzona(b) > uszkodzona(a)) > 0).length;
    const zeStrata = wszystkie.filter((stany) => stany.some((s) => s.blysk > 0)).length;
    expect(Math.min(...strzaly)).toBeGreaterThan(0);
    expect(Math.min(...trafione)).toBeGreaterThan(0);
    expect(zDdr5 / RUND).toBeGreaterThan(0.25);
    expect(zeStrata / RUND).toBeGreaterThan(0.9);
    // Nic nie kończy się od razu: widz zdąży zobaczyć grę
    expect(Math.min(...dlugosci)).toBeGreaterThanOrEqual(8_000);
  });
});

describe("obraz na matrycy", () => {
  it("25 diod: kości jasnością jak w grze, statek jasnością żyć", () => {
    const s: Demo = {
      ...nowaGra(1),
      statek: 1,
      zycia: 2,
      pocisk: { x: 1, y: 2 },
      kosci: [kosc(0, 0), kosc(4, 1, { ddr5: true }), kosc(3, 3, { ddr5: true, uszkodzona: true })],
    };
    const diody = obraz(s);
    expect(diody).toHaveLength(25);
    expect(diody[0]).toBe(30);
    expect(diody[1 * 5 + 4]).toBe(200);
    expect(diody[3 * 5 + 3]).toBe(90);
    expect(diody[2 * 5 + 1]).toBe(255);
    expect(diody[4 * 5 + 1]).toBe(90);
    expect(diody.filter((j) => j > 0)).toHaveLength(5);
  });

  it("przeoczona kość świeci tak samo jak każda inna", () => {
    const s: Demo = { ...nowaGra(1), kosci: [kosc(0, 0, { przeoczona: true }), kosc(1, 0, { ddr5: true, przeoczona: true })] };
    expect(obraz(s).slice(0, 2)).toEqual([JASNOSC.ddr4, JASNOSC.ddr5]);
  });

  it("poziomy świecenia na stronie rozróżniają DDR4, uszkodzoną DDR5, DDR5 i pełną jasność", () => {
    expect([0, 25, 30, 90, 120, 200, 255].map(poziom)).toEqual([0, 1, 1, 2, 2, 3, 4]);
  });
});
