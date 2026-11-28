import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  DUZY_EKRAN,
  GAME_OVER_MS,
  koniecDema,
  krokCyklu,
  moznaPokazac,
  ruchCyklu,
  startCyklu,
  widacPokaz,
  type Cykl,
  type Faza,
  type Warunki,
} from "@/lib/atrakcja";

// Ekran pokazowy (WF-19): po 30 s bez ruchu demo, które kończy przegrana bota albo limit 20 s,
// potem GAME OVER, 20 s tabeli i znowu demo, w kółko
const S = 1_000;
// GAME OVER ma trwać ok. 2–3 s (osobny test), więc granice za nim liczą się od stałej, a nie od 2,5 s
const GO = GAME_OVER_MS;
const teraz = (c: Cykl, t: number) => krokCyklu(c, t);
const faza = (c: Cykl, t: number) => krokCyklu(c, t).cykl.faza;
// Stan cyklu w chwili t od wejścia na stronę w chwili 0, bez aktywności i bez przegranej bota
const od0 = (t: number) => krokCyklu(startCyklu(0), t).cykl;

describe("start: 30 s bez ruchu", () => {
  it("przez pierwsze 30 s widać tabelę", () => {
    expect(teraz(startCyklu(0), 0)).toEqual({ cykl: { faza: "czeka", od: 0, seria: 0 }, doZmiany: 30 * S });
    expect(teraz(startCyklu(0), 30 * S - 1)).toEqual({ cykl: { faza: "czeka", od: 0, seria: 0 }, doZmiany: 1 });
  });

  it("po 30 s zaczyna się demo pierwszej rundy, najwyżej na 20 s", () => {
    expect(teraz(startCyklu(0), 30 * S)).toEqual({ cykl: { faza: "demo", od: 30 * S, seria: 1 }, doZmiany: 20 * S });
  });

  it("30 s liczy się od zamontowania strony rankingu (np. powrót z /docs po 62 s), seria zostaje", () => {
    const c = startCyklu(62 * S, 3);
    expect(teraz(c, 62 * S)).toEqual({ cykl: { faza: "czeka", od: 62 * S, seria: 3 }, doZmiany: 30 * S });
    expect(faza(c, 92 * S - 1)).toBe("czeka");
    expect(teraz(c, 92 * S).cykl).toEqual({ faza: "demo", od: 92 * S, seria: 4 });
    expect(startCyklu(5 * S).seria).toBe(0);
  });
});

describe("koniec demo", () => {
  const demo = od0(30 * S);

  it("przegrana bota: GAME OVER od tej chwili, potem 20 s tabeli i demo kolejnej rundy", () => {
    const przegrana = 42_300;
    const tabela = przegrana + GO;
    const koniec = koniecDema(demo, przegrana);
    expect(koniec).toEqual({ faza: "koniec", od: przegrana, seria: 1 });
    expect(teraz(koniec, przegrana).doZmiany).toBe(GO);
    expect(faza(koniec, tabela - 1)).toBe("koniec");
    expect(teraz(koniec, tabela)).toEqual({ cykl: { faza: "tabela", od: tabela, seria: 1 }, doZmiany: 20 * S });
    expect(faza(koniec, tabela + 20 * S - 1)).toBe("tabela");
    expect(teraz(koniec, tabela + 20 * S)).toEqual({ cykl: { faza: "demo", od: tabela + 20 * S, seria: 2 }, doZmiany: 20 * S });
  });

  it("bez przegranej demo kończy limit 20 s, potem tak samo GAME OVER i tabela", () => {
    expect(teraz(demo, 50 * S - 1)).toEqual({ cykl: demo, doZmiany: 1 });
    expect(teraz(demo, 50 * S)).toEqual({ cykl: { faza: "koniec", od: 50 * S, seria: 1 }, doZmiany: GO });
    expect(teraz(demo, 50 * S + GO - 1).cykl.faza).toBe("koniec");
    expect(teraz(demo, 50 * S + GO).cykl).toEqual({ faza: "tabela", od: 50 * S + GO, seria: 1 });
    expect(teraz(demo, 70 * S + GO).cykl).toEqual({ faza: "demo", od: 70 * S + GO, seria: 2 });
  });

  it("GAME OVER trwa 2–3 s", () => {
    const { doZmiany } = teraz(koniecDema(demo, 40 * S), 40 * S);
    expect(doZmiany).toBeGreaterThanOrEqual(2 * S);
    expect(doZmiany).toBeLessThanOrEqual(3 * S);
  });

  it("przegrana zgłoszona po limicie: GAME OVER od chwili limitu, nie później", () => {
    expect(koniecDema(demo, 51 * S)).toEqual({ faza: "koniec", od: 50 * S, seria: 1 });
  });

  it("przegrana zgłoszona poza demo (spóźniona) nic nie zmienia", () => {
    for (const t of [10 * S, 51 * S, 60 * S]) {
      const c = od0(t);
      expect(c.faza).not.toBe("demo");
      expect(koniecDema(c, t)).toEqual(c);
    }
  });

  it("spóźniony timer przechodzi przez wszystkie fazy, które minęły", () => {
    // 30 s czekania, 20 s demo, GAME OVER, 20 s tabeli i 5 s drugiego demo
    const drugieDemo = 70 * S + GO;
    expect(teraz(startCyklu(0), drugieDemo + 5 * S)).toEqual({ cykl: { faza: "demo", od: drugieDemo, seria: 2 }, doZmiany: 15 * S });
  });
});

describe("aktywność w każdej fazie: od razu tabela i 30 s od nowa", () => {
  // Faza i chwila, w której trwa (od wejścia na stronę, bez aktywności i bez przegranej bota)
  const przypadki: [Faza, number][] = [
    ["czeka", 10 * S],
    ["demo", 35 * S],
    ["koniec", 51 * S],
    ["tabela", 60 * S],
  ];

  it.each(przypadki)("%s", (f, t) => {
    const c = od0(t);
    expect(c.faza).toBe(f);
    const po = ruchCyklu(c, t);
    expect(teraz(po, t)).toEqual({ cykl: { faza: "czeka", od: t, seria: c.seria }, doZmiany: 30 * S });
    expect(faza(po, t + 30 * S - 1)).toBe("czeka");
    expect(teraz(po, t + 30 * S).cykl).toEqual({ faza: "demo", od: t + 30 * S, seria: c.seria + 1 });
  });

  it("bez aktywności w tych chwilach byłby pokaz, z aktywnością jest tabela", () => {
    // klik w 25 s: w 30 s bez kliku byłoby demo
    expect(faza(startCyklu(0), 30 * S)).toBe("demo");
    expect(faza(ruchCyklu(od0(25 * S), 25 * S), 30 * S)).toBe("czeka");
    // klik w tabeli między rundami (60 s): na początku drugiego demo bez kliku byłoby demo
    expect(faza(startCyklu(0), 70 * S + GO)).toBe("demo");
    expect(faza(ruchCyklu(od0(60 * S), 60 * S), 70 * S + GO)).toBe("czeka");
  });

  it("przegrana zgłoszona tuż po aktywności nie włącza GAME OVER", () => {
    const po = ruchCyklu(od0(35 * S), 35 * S);
    expect(koniecDema(po, 35 * S)).toEqual(po);
  });
});

describe("kolejne rundy", () => {
  it("seria rośnie o jeden przy każdym demo, a GAME OVER i tabela jej nie zmieniają", () => {
    let c = startCyklu(0);
    const przejscia: [Faza, number][] = [];
    for (let t = 0; t <= 200 * S; t += 100) {
      const przed = c.faza;
      // bot przegrywa po 12 s każdej rundy
      if (c.faza === "demo" && t - c.od >= 12 * S) c = koniecDema(c, t);
      c = krokCyklu(c, t).cykl;
      if (c.faza !== przed) przejscia.push([c.faza, c.seria]);
    }
    expect(przejscia.slice(0, 7)).toEqual([
      ["demo", 1],
      ["koniec", 1],
      ["tabela", 1],
      ["demo", 2],
      ["koniec", 2],
      ["tabela", 2],
      ["demo", 3],
    ]);
    // 30 s, potem rundy: 12 s demo, GAME OVER, 20 s tabeli
    expect(c.seria).toBe(1 + Math.floor((200 * S - 30 * S) / (12 * S + GO + 20 * S)));
  });

  it("czas do zmiany zawsze prowadzi do następnej fazy", () => {
    for (let t = 0; t < 300 * S; t += 777) {
      const { cykl, doZmiany } = krokCyklu(startCyklu(0), t);
      expect(doZmiany).toBeGreaterThan(0);
      expect(faza(startCyklu(0), t + doZmiany)).not.toBe(cykl.faza);
      expect(faza(startCyklu(0), t + doZmiany - 1)).toBe(cykl.faza);
    }
  });
});

describe("co zasłania tabelę", () => {
  it("demo i GAME OVER tak, czekanie i tabela między rundami nie", () => {
    expect((["czeka", "demo", "koniec", "tabela"] as Faza[]).map(widacPokaz)).toEqual([false, true, true, false]);
  });
});

describe("kiedy pokaz w ogóle może się pojawić", () => {
  const wszystko: Warunki = { duzyEkran: true, ograniczonyRuch: false, widoczna: true, polaczenie: true, rekord: false, test: false };

  it("duży ekran, bez ograniczonego ruchu, karta na wierzchu, API działa, bez ekranu rekordu i testu pamięci", () => {
    expect(moznaPokazac(wszystko)).toBe(true);
  });

  it("każdy warunek osobno blokuje pokaz", () => {
    expect(moznaPokazac({ ...wszystko, duzyEkran: false })).toBe(false);
    expect(moznaPokazac({ ...wszystko, ograniczonyRuch: true })).toBe(false);
    expect(moznaPokazac({ ...wszystko, widoczna: false })).toBe(false);
    expect(moznaPokazac({ ...wszystko, polaczenie: false })).toBe(false);
    expect(moznaPokazac({ ...wszystko, rekord: true })).toBe(false);
    expect(moznaPokazac({ ...wszystko, test: true })).toBe(false);
  });

  it("koniec testu pamięci liczy 30 s od nowa: pokaz po 30 s od końca testu, nie od wejścia", () => {
    // Test trwa od 0 do 2,1 s: do tej chwili pokaz niemożliwy, potem cykl startuje od końca testu
    expect(moznaPokazac({ ...wszystko, test: true })).toBe(false);
    const c = startCyklu(2_100);
    expect(krokCyklu(c, 30 * S + 2_099).cykl.faza).toBe("czeka");
    expect(krokCyklu(c, 30 * S + 2_100).cykl.faza).toBe("demo");
  });

  it("duży ekran to ten sam warunek co tryb TV w globals.css", () => {
    const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
    expect(css).toContain(`@media ${DUZY_EKRAN} {\n  .ekran {`);
  });
});
