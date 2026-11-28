import { describe, expect, it } from "vitest";
import { linieKineskopu } from "@/lib/kineskop";

// Linie kineskopu (WF-22): pas i okres na całych pikselach urządzenia, pas zawsze przez jedną trzecią okresu
const urzadzenie = (px: number, skala: number) => px * skala;
const calkowite = (x: number) => Math.abs(x - Math.round(x)) < 1e-9;

describe("linie kineskopu a skala ekranu", () => {
  it("zwykły ekran: 1 px pasa co 3 px, jak dotąd", () => {
    expect(linieKineskopu(1)).toEqual({ linia: 1, okres: 3 });
  });

  it("ekrany ze skalą całkowitą (Retina, telefon): ten sam wygląd w pikselach CSS", () => {
    expect(linieKineskopu(2)).toEqual({ linia: 1, okres: 3 });
    expect(linieKineskopu(3)).toEqual({ linia: 1, okres: 3 });
  });

  it("skale ułamkowe: pas i okres na całych pikselach urządzenia", () => {
    for (const skala of [0.5, 0.67, 0.75, 0.8, 0.9, 1.1, 1.25, 1.5, 1.75, 2.25, 2.5, 2.625, 3.5]) {
      const { linia, okres } = linieKineskopu(skala);
      expect(calkowite(urzadzenie(linia, skala)), `pas przy ${skala}`).toBe(true);
      expect(calkowite(urzadzenie(okres, skala)), `okres przy ${skala}`).toBe(true);
      expect(urzadzenie(linia, skala)).toBeGreaterThanOrEqual(1);
    }
  });

  it("125 % i 150 %: 1 piksel pasa co 3 i 2 piksele co 6", () => {
    expect(urzadzenie(linieKineskopu(1.25).linia, 1.25)).toBeCloseTo(1);
    expect(urzadzenie(linieKineskopu(1.25).okres, 1.25)).toBeCloseTo(3);
    expect(urzadzenie(linieKineskopu(1.5).linia, 1.5)).toBeCloseTo(2);
    expect(urzadzenie(linieKineskopu(1.5).okres, 1.5)).toBeCloseTo(6);
  });

  it("pas zawsze przez jedną trzecią okresu, więc tekst przyciemnia się tak samo przy każdej skali", () => {
    for (let skala = 0.25; skala <= 4; skala += 0.05) {
      const { linia, okres } = linieKineskopu(skala);
      expect(linia / okres).toBeCloseTo(1 / 3);
    }
  });

  it("okres w pikselach CSS zostaje blisko 3 px (linie nie robią się dwa razy gęstsze ani rzadsze)", () => {
    for (let skala = 0.8; skala <= 4; skala += 0.05) {
      const { okres } = linieKineskopu(skala);
      expect(okres).toBeGreaterThanOrEqual(2);
      expect(okres).toBeLessThanOrEqual(4.5);
    }
  });

  it("brak albo zła skala: jak zwykły ekran", () => {
    for (const zla of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) expect(linieKineskopu(zla)).toEqual({ linia: 1, okres: 3 });
  });
});
