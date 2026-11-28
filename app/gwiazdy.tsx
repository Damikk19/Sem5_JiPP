"use client";

// Gwiazdy pod treścią strony rankingu (lib/gwiazdy.ts). Ruch i migotanie to animacje CSS samego przesunięcia
// (transform) i przezroczystości (opacity) gotowych warstw, więc liczy je kompozytor: przeglądarka nie rysuje
// gwiazd od nowa, nie przelicza układu strony, a zajęty kod strony (pokaz, React) nie szarpie ruchu. Kiedy jadą
// i migają, a kiedy stoją, decyduje CSS (tylko duży ekran i bez ograniczonego ruchu); tutaj tylko zatrzymanie,
// gdy karta jest w tle. Grupy migotania są w środku swojej warstwy, więc jadą razem z nią.
import type { CSSProperties } from "react";
import { FAZA_MS, MIGANIE, obrazWarstwy, ruchWarstwy, warstwyGwiazd } from "@/lib/gwiazdy";
import { useWidoczna } from "./przegladarka";

const WARSTWY = warstwyGwiazd().map((w) => {
  const { kroki, czasMs } = ruchWarstwy(w);
  const kafel = `${w.kafel}px ${w.kafel}px`;
  return {
    ruch: {
      backgroundImage: obrazWarstwy(w, 0),
      backgroundSize: kafel,
      animationDuration: `${czasMs}ms`,
      animationTimingFunction: `steps(${kroki})`,
      animationDelay: `${-FAZA_MS}ms`,
      "--kafel": `${w.kafel}px`,
    } as CSSProperties,
    miganie: MIGANIE.map(
      (m, i): CSSProperties => ({
        backgroundImage: obrazWarstwy(w, i + 1),
        backgroundSize: kafel,
        animationDuration: `${m.okresMs}ms`,
        animationDelay: `${m.opoznienieMs}ms`,
      }),
    ),
  };
});

export default function Gwiazdy() {
  const widoczna = useWidoczna();
  return (
    <div className={widoczna ? "gwiazdy" : "gwiazdy stoja"} aria-hidden>
      {WARSTWY.map(({ ruch, miganie }, i) => (
        <div key={i} className="gwiazdy-warstwa" style={ruch}>
          {miganie.map((styl, j) => (
            <div key={j} className="gwiazdy-miga" style={styl} />
          ))}
        </div>
      ))}
    </div>
  );
}
