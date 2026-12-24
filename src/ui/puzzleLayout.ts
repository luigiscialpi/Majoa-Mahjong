/** Misure che i rompicapi dell'originale condividono: il lato di una casella che sta nello schermo (`sizeFor`) e l'anello dell'aiuto (`.hintA`). */

/**
 * `sizeFor(cols, rows, pad)` dell'originale: il lato più grande per cui `columns` colonne stanno nella larghezza (meno 28, al più 380) e
 * `rows` righe nell'altezza (meno `pad`), mai sotto 34. Le righe possono essere frazionarie (`r * 2 + .9` di Trova le differenze).
 */
export function sizeFor(columns: number, rows: number, pad: number, windowWidth: number, windowHeight: number): number {
  const availableWidth = Math.min(windowWidth - 28, 380);
  return Math.max(34, Math.floor(Math.min(availableWidth / columns, (windowHeight - pad) / rows)));
}

/** `#puzBody`: l'intervallo di 12 tra le parti di un rompicapo (la frase, le griglie, i pulsanti). */
export const BODY_GAP = 12;

/** `.difnote`: le frasi di istruzioni dentro un rompicapo (12,5 con righe di 1,35), azzurre sul feltro. */
export const DIF_NOTE = { size: 12.5, lineHeight: 1.35, caption: '#d6e6ff' } as const;

/** `.hintA`: un anello di 4 dp giallo, a 2 dp dal bordo esterno della casella (`outline-offset: -2px`). */
export const HINT_RING = { color: '#ffe27a', width: 4, inset: 2 } as const;
