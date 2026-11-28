"use client";

// Kineskop nad całą stroną, także nad ekranem rekordu i testem pamięci: linie, ciemniejsze rogi i lekka czerwona
// poświata od krawędzi. Nic nie przechwytuje (pointer-events: none) i czytnik ekranu go pomija.
// Okres linii zależy od skali ekranu (lib/kineskop.ts), a tę zna dopiero przeglądarka, więc do pierwszego efektu
// CSS ma wartości dla skali 1 (te same pasują też do skali 2 i 3).
import { useEffect, useState, type CSSProperties } from "react";
import { linieKineskopu, type Linie } from "@/lib/kineskop";

export default function Kineskop() {
  const [linie, setLinie] = useState<Linie | null>(null);

  useEffect(() => {
    let mq: MediaQueryList | null = null;
    // Skala zmienia się przy powiększeniu w przeglądarce (zmienia też rozmiar okna w pikselach CSS)
    // i po przeniesieniu okna na monitor z inną skalą (zmiana wyniku media query)
    const ustaw = () => {
      const skala = window.devicePixelRatio;
      const nowe = linieKineskopu(skala);
      setLinie((stare) => (stare && stare.linia === nowe.linia && stare.okres === nowe.okres ? stare : nowe));
      mq?.removeEventListener("change", ustaw);
      mq = window.matchMedia(`(resolution: ${skala}dppx)`);
      mq.addEventListener("change", ustaw);
    };
    ustaw();
    window.addEventListener("resize", ustaw);
    return () => {
      mq?.removeEventListener("change", ustaw);
      window.removeEventListener("resize", ustaw);
    };
  }, []);

  const styl = linie ? ({ "--linia": `${linie.linia}px`, "--okres": `${linie.okres}px` } as CSSProperties) : undefined;
  return <div className="kineskop" aria-hidden style={styl} />;
}
