// Linie kineskopu: ciemny pas przez jedną trzecią okresu, jak 1 px co 3 px na zwykłym ekranie.
// Przeglądarka rysuje ostre pasy na całych pikselach urządzenia, więc przy skali ekranu 1,25, 1,5 czy 1,75
// (powiększenie w systemie albo w przeglądarce) pas 1 px CSS co 3 px wypada raz na 3, raz na 4 piksele
// i ma raz 1, raz 2 piksele grubości: na ekranie widać nierówne prążki (mora). Dlatego pas i okres są liczone
// w pikselach urządzenia i dopiero potem zamieniane na piksele CSS.

export type Linie = { linia: number; okres: number };

// Grubość pasu i okres w pikselach CSS dla danej skali ekranu (window.devicePixelRatio)
export function linieKineskopu(skala: number): Linie {
  const s = Number.isFinite(skala) && skala > 0 ? skala : 1;
  // Pas ma tyle pikseli urządzenia, ile mniej więcej ma 1 px CSS, ale co najmniej jeden
  const pas = Math.max(1, Math.round(s));
  return { linia: pas / s, okres: (3 * pas) / s };
}
