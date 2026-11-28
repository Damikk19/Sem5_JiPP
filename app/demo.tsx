"use client";

// Ekran pokazowy w miejscu tabeli: demo gry na dużej matrycy 5x5 jak na micro:bicie, gra bot (lib/demo.ts).
// Każda runda to nowa partia, a po niej miga GAME OVER. Pod matrycą na zmianę INSERT COIN i zachęta do gry.
// Tabela zostaje pod spodem w DOM, więc czytnik ekranu dalej ją czyta, a pokaz jest aria-hidden.
import { useEffect, useState } from "react";
import { JASNOSC, KROK_MS, koniecPartii, krok, nowaGra, obraz, poziom, ziarnoRundy } from "@/lib/demo";

type Props = {
  // numer rundy pokazu: z niego ziarno partii
  seria: number;
  // cykl pokazu jest już w GAME OVER (np. po limicie czasu demo)
  koniec: boolean;
  // bot stracił ostatnie życie
  naKoniec: () => void;
};

export default function Demo({ seria, koniec, naKoniec }: Props) {
  const [stan, setStan] = useState(() => nowaGra(ziarnoRundy(seria)));
  const przegrana = koniecPartii(stan);
  // Po przegranej GAME OVER od razu, bez klatki z pustą planszą przed odpowiedzią cyklu
  const gameOver = koniec || przegrana;

  useEffect(() => {
    if (gameOver) return;
    const timer = setInterval(() => setStan(krok), KROK_MS);
    return () => clearInterval(timer);
  }, [gameOver]);

  useEffect(() => {
    if (przegrana) naKoniec();
  }, [przegrana, naKoniec]);

  return (
    <div className="demo" aria-hidden>
      <p className="demo-napis swieci">DEMO</p>
      {gameOver ? (
        <div className="demo-koniec">
          <p className="swieci">GAME OVER</p>
        </div>
      ) : (
        <div className="demo-matryca">
          {obraz(stan).map((jasnosc, i) => (
            <span key={i} className={`demo-dioda j${poziom(jasnosc)}`} />
          ))}
        </div>
      )}
      {/* Na zmianę w tym samym miejscu, żeby nie migały dwa napisy naraz */}
      <p className="demo-zacheta swieci">
        <span className="demo-moneta">INSERT COIN</span>
        <span className="demo-graj">GRAJ NA MICRO:BICIE</span>
      </p>
      <div className="demo-punkty">
        <p>
          <span className={`demo-dioda j${poziom(JASNOSC.ddr4)}`} /> DDR4 = 1 PKT
        </p>
        <p>
          <span className={`demo-dioda j${poziom(JASNOSC.ddr5)}`} /> DDR5 = 3 PKT
        </p>
      </div>
    </div>
  );
}
