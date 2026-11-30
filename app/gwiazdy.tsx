"use client";

// Gwiazdy pod treścią strony rankingu (lib/gwiazdy.ts). Ruch i migotanie to animacje CSS samego przesunięcia
// (transform) i przezroczystości (opacity) gotowych warstw, więc liczy je kompozytor: przeglądarka nie rysuje
// gwiazd od nowa, nie przelicza układu strony, a zajęty kod strony (pokaz, React) nie szarpie ruchu. Kiedy jadą
// i migają, a kiedy stoją, decyduje CSS (tylko duży ekran i bez ograniczonego ruchu); tutaj zatrzymanie, gdy karta
// jest w tle, i korekta fazy ruchu. Migające gwiazdy są w środku swojej warstwy, więc jadą razem z nią.
import { useEffect, useRef, type CSSProperties } from "react";
import { FAZA_MS, KOREKTA_CO_MS, korygujFaze, obrazyWarstwy, RUCH, ruchWarstwy, warstwyGwiazd } from "@/lib/gwiazdy";
import { useMedia, useWidoczna } from "./przegladarka";

const WARSTWY = warstwyGwiazd().map((w) => {
  const { kroki, czasMs } = ruchWarstwy(w);
  const { tlo, miga } = obrazyWarstwy(w);
  const kafel = `${w.kafel}px ${w.kafel}px`;
  return {
    ruch: {
      backgroundImage: tlo,
      backgroundSize: kafel,
      animationDuration: `${czasMs}ms`,
      animationTimingFunction: `steps(${kroki})`,
      animationDelay: `${-FAZA_MS}ms`,
      "--kafel": `${w.kafel}px`,
    } as CSSProperties,
    miganie: {
      backgroundImage: miga,
      backgroundSize: kafel,
      animationDuration: `${w.miganie.okresMs}ms`,
      animationDelay: `${w.miganie.opoznienieMs}ms`,
    } as CSSProperties,
  };
});

export default function Gwiazdy() {
  const widoczna = useWidoczna();
  const jada = useMedia(RUCH) && widoczna;
  const pole = useRef<HTMLDivElement>(null);

  // Korekta fazy ruchu (lib/gwiazdy.ts) co KOREKTA_CO_MS, w klatce (czas klatki = czas osi animacji). Tylko kiedy
  // warstwy naprawdę jadą: na telefonie, przy ograniczonym ruchu i w karcie w tle nie ma żadnego timera.
  useEffect(() => {
    if (!jada) return;
    let klatka = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sprawdz = () => {
      const teraz = document.timeline.currentTime;
      if (typeof teraz === "number") {
        const animacje = [...(pole.current?.querySelectorAll(".gwiazdy-warstwa") ?? [])].flatMap((e) => e.getAnimations().slice(0, 1));
        korygujFaze(animacje, teraz);
      }
      timer = setTimeout(() => {
        klatka = requestAnimationFrame(sprawdz);
      }, KOREKTA_CO_MS);
    };
    klatka = requestAnimationFrame(sprawdz);
    return () => {
      cancelAnimationFrame(klatka);
      clearTimeout(timer);
    };
  }, [jada]);

  return (
    <div ref={pole} className={widoczna ? "gwiazdy" : "gwiazdy stoja"} aria-hidden>
      {WARSTWY.map(({ ruch, miganie }, i) => (
        <div key={i} className="gwiazdy-warstwa" style={ruch}>
          <div className="gwiazdy-miga" style={miganie} />
        </div>
      ))}
    </div>
  );
}
