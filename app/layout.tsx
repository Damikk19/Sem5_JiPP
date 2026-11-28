import type { Metadata } from "next";
import { Tiny5 } from "next/font/google";
import { OPEN_GRAPH, OPIS, TYTUL } from "@/lib/metadata";
import { SKRYPT_TESTU } from "@/lib/test-pamieci";
import "./globals.css";
import Kineskop from "./kineskop";

// Pixelowy font z pełnymi polskimi znakami (akcenty nad wielką literą mieszczą się w siatce)
const pixel = Tiny5({
  variable: "--font-pixel",
  weight: "400",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://sem5-jipp.vercel.app"),
  title: TYTUL,
  description: OPIS,
  openGraph: OPEN_GRAPH,
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pl" className={`${pixel.variable} h-full antialiased`}>
      <head>
        {/* Przy kolejnym wejściu w tej samej karcie chowa test pamięci (app/test-pamieci.tsx), zanim strona się narysuje.
            W głównym układzie, bo ten React tylko hydratuje: skrypt nigdy nie jest renderowany w przeglądarce. */}
        <script>{SKRYPT_TESTU}</script>
        {/* Bez JavaScriptu testu nie ma: strona i linki od pierwszego malowania */}
        <noscript>
          <style>{".test-pamieci{display:none}"}</style>
        </noscript>
      </head>
      <body className="min-h-full flex flex-col">
        {children}
        <Kineskop />
      </body>
    </html>
  );
}
