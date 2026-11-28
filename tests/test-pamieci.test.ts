import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { KLUCZ_TESTU, linieTestu, nastepnaZmiana, pokazacTest, SKRYPT_TESTU, TEST_MS, ZAPIS_TESTU } from "@/lib/test-pamieci";

// Test pamięci przy wejściu (WF-24): raz na wizytę, ok. 2 s, linie po kolei, LINK OK tylko z danymi z API
const widoczne = (t: number, polaczenie = true) =>
  linieTestu(t, polaczenie)
    .filter((l) => l.widac)
    .map((l) => `${l.tekst}${l.kropki ? ` ...${l.ok ? " OK" : ""}` : ""}`);

describe("kiedy pokazać test", () => {
  it("pierwsze wejście w karcie: tak", () => {
    expect(pokazacTest({ zapis: null, pokazany: false, ograniczonyRuch: false })).toBe(true);
  });

  it("kolejne wejście w tej samej karcie (flaga w sessionStorage): nie", () => {
    expect(pokazacTest({ zapis: ZAPIS_TESTU, pokazany: false, ograniczonyRuch: false })).toBe(false);
  });

  it("ograniczony ruch: nigdy", () => {
    expect(pokazacTest({ zapis: null, pokazany: false, ograniczonyRuch: true })).toBe(false);
    expect(pokazacTest({ zapis: undefined, pokazany: false, ograniczonyRuch: true })).toBe(false);
  });

  it("bez działającego storage: raz na załadowanie strony", () => {
    expect(pokazacTest({ zapis: undefined, pokazany: false, ograniczonyRuch: false })).toBe(true);
    expect(pokazacTest({ zapis: undefined, pokazany: true, ograniczonyRuch: false })).toBe(false);
  });

  it("już pokazany w tym załadowaniu (np. powrót z opisu API), nawet gdy flaga się nie zapisała", () => {
    expect(pokazacTest({ zapis: null, pokazany: true, ograniczonyRuch: false })).toBe(false);
  });

  it("inna wartość pod kluczem nie liczy się jako test, który już był", () => {
    expect(pokazacTest({ zapis: "0", pokazany: false, ograniczonyRuch: false })).toBe(true);
  });
});

describe("linie testu", () => {
  it("na starcie tylko nazwa gry, reszta linii zajmuje już miejsce (napisy nie skaczą)", () => {
    expect(widoczne(0)).toEqual(["RAM INVADERS"]);
    expect(linieTestu(0, false)).toHaveLength(4);
  });

  it("linie pojawiają się po kolei, każda najpierw z kropkami, potem z OK", () => {
    const kolejne: string[][] = [];
    for (let t = 0; t < TEST_MS; t += 10) {
      const w = widoczne(t);
      if (JSON.stringify(w) !== JSON.stringify(kolejne.at(-1))) kolejne.push(w);
    }
    expect(kolejne).toEqual([
      ["RAM INVADERS"],
      ["RAM INVADERS", "RAM CHECK 0000-FFFF ..."],
      ["RAM INVADERS", "RAM CHECK 0000-FFFF ... OK"],
      ["RAM INVADERS", "RAM CHECK 0000-FFFF ... OK", "ROM CHECK ..."],
      ["RAM INVADERS", "RAM CHECK 0000-FFFF ... OK", "ROM CHECK ... OK"],
      ["RAM INVADERS", "RAM CHECK 0000-FFFF ... OK", "ROM CHECK ... OK", "LINK ..."],
      ["RAM INVADERS", "RAM CHECK 0000-FFFF ... OK", "ROM CHECK ... OK", "LINK ... OK"],
    ]);
  });

  it("wszystkie linie z OK, zanim test się skończy (widać je chwilę)", () => {
    expect(widoczne(TEST_MS - 300)).toEqual(["RAM INVADERS", "RAM CHECK 0000-FFFF ... OK", "ROM CHECK ... OK", "LINK ... OK"]);
  });

  it("bez danych z API LINK zostaje z kropkami do końca testu", () => {
    expect(widoczne(TEST_MS - 1, false).at(-1)).toBe("LINK ...");
    expect(widoczne(TEST_MS - 1, false).slice(0, 3)).toEqual(widoczne(TEST_MS - 1, true).slice(0, 3));
  });

  it("dane z API w ostatniej chwili: OK pojawia się od razu", () => {
    const t = TEST_MS - 100;
    expect(widoczne(t, false).at(-1)).toBe("LINK ...");
    expect(widoczne(t, true).at(-1)).toBe("LINK ... OK");
  });
});

describe("czas testu", () => {
  it("ok. 2 s", () => {
    expect(TEST_MS).toBeGreaterThanOrEqual(1_500);
    expect(TEST_MS).toBeLessThanOrEqual(2_500);
  });

  it("kolejna zmiana obrazu zawsze później, a ostatnia to koniec testu", () => {
    const chwile = [0];
    while (chwile.at(-1)! < TEST_MS) chwile.push(nastepnaZmiana(chwile.at(-1)!));
    expect(chwile.at(-1)).toBe(TEST_MS);
    for (let i = 1; i < chwile.length; i++) expect(chwile[i]).toBeGreaterThan(chwile[i - 1]);
    // Między chwilami zmian obraz stoi, a w każdej z nich (poza końcem testu) się zmienia
    for (let i = 0; i < chwile.length - 1; i++) {
      expect(linieTestu(chwile[i + 1] - 1, true)).toEqual(linieTestu(chwile[i], true));
      if (chwile[i + 1] < TEST_MS) expect(linieTestu(chwile[i + 1], true)).not.toEqual(linieTestu(chwile[i], true));
    }
  });

  it("po końcu testu następna zmiana to koniec (timer nie czeka dłużej)", () => {
    expect(nastepnaZmiana(TEST_MS)).toBe(TEST_MS);
    expect(nastepnaZmiana(TEST_MS + 500)).toBe(TEST_MS);
  });
});

describe("skrypt w HTML, który chowa test przy kolejnym wejściu", () => {
  // Skrypt uruchomiony jak w przeglądarce: jako zwykły skrypt w zasięgu globalnym (z dokumentem i sessionStorage)
  function uruchom(sessionStorage: { getItem: (k: string) => string | null }) {
    const dodane: { textContent: string }[] = [];
    const document = {
      createElement: () => ({ textContent: "" }),
      head: {
        appendChild: <T extends { textContent: string }>(el: T) => {
          dodane.push(el);
          return el;
        },
      },
    };
    const okno: Record<string, unknown> = { sessionStorage, document };
    // Osobny kontekst jak okno przeglądarki: zmienna zadeklarowana w skrypcie zostaje w nim jako globalna
    runInNewContext(SKRYPT_TESTU, okno);
    return { style: dodane.map((el) => el.textContent), globalne: Object.keys(okno).filter((k) => k !== "sessionStorage" && k !== "document") };
  }

  it("nie zostawia zmiennych globalnych", () => {
    expect(uruchom({ getItem: () => ZAPIS_TESTU }).globalne).toEqual([]);
    expect(SKRYPT_TESTU).not.toMatch(/\b(var|let|const|function)\b/);
  });

  it("flaga w sessionStorage: dodaje styl chowający test", () => {
    expect(uruchom({ getItem: (k) => (k === KLUCZ_TESTU ? ZAPIS_TESTU : null) }).style).toEqual([".test-pamieci{display:none}"]);
  });

  it("bez flagi nic nie robi", () => {
    expect(uruchom({ getItem: () => null }).style).toEqual([]);
  });

  it("zablokowany storage: nic nie robi i nie rzuca błędu (test pokaże się raz na załadowanie)", () => {
    expect(
      uruchom({
        getItem: () => {
          throw new Error("SecurityError");
        },
      }).style,
    ).toEqual([]);
  });
});
