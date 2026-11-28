"use client";

// Gwiazdy pod treścią strony rankingu (lib/gwiazdy.ts). Ruch to animacja CSS samego przesunięcia (transform) gotowych
// warstw, więc liczy ją kompozytor: przeglądarka nie rysuje gwiazd od nowa, nie przelicza układu strony, a zajęty kod
// strony (pokaz, React) nie szarpie ruchu. Kiedy jedzie, a kiedy stoi, decyduje CSS (tylko duży ekran i bez
// ograniczonego ruchu); tutaj tylko zatrzymanie, gdy karta jest w tle.
import type { CSSProperties } from "react";
import { FAZA_MS, obrazWarstwy, ruchWarstwy, warstwyGwiazd } from "@/lib/gwiazdy";
import { useWidoczna } from "./przegladarka";

const WARSTWY = warstwyGwiazd().map((w) => {
  const { kroki, czasMs } = ruchWarstwy(w);
  return {
    backgroundImage: obrazWarstwy(w),
    backgroundSize: `${w.kafel}px ${w.kafel}px`,
    animationDuration: `${czasMs}ms`,
    animationTimingFunction: `steps(${kroki})`,
    animationDelay: `${-FAZA_MS}ms`,
    "--kafel": `${w.kafel}px`,
  } as CSSProperties;
});

export default function Gwiazdy() {
  const widoczna = useWidoczna();
  return (
    <div className={widoczna ? "gwiazdy" : "gwiazdy stoja"} aria-hidden>
      {WARSTWY.map((styl, i) => (
        <div key={i} className="gwiazdy-warstwa" style={styl} />
      ))}
    </div>
  );
}
