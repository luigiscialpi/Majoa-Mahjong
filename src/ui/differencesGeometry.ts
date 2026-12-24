import { HUE_ROTATE_DEGREES, HUE_SATURATE } from '../domain/differencesPuzzle';
import { DIF_NOTE, sizeFor } from './puzzleLayout';

/** Le misure e i colori di Trova le differenze, come nell'originale: `.dgrid`, `.dcell`, `.bdg`, `.difnote` e le righe di `buildDiff`. */
export const GRID_GAP = 6;
/** `.dcell`: cartone con 3 di margine, raggio 10 e ombra piena di 3; l'altezza è 1,18 volte la larghezza, che non supera 96. */
export const CELL = { pad: 3, radius: 10, shadow: 3, ratio: 1.18, maxWidth: 96 } as const;
/** Gli anelli di `.dcell.ok` e `.dcell.bad`: 4 dp dentro la casella, verde se trovata, rosso se sbagliata. */
export const RING = { width: 4, ok: '#1fbf5a', bad: '#ff5252' } as const;
/** L'oggetto in più (`.bdg`): a 2 dal bordo destro e a 0 da quello alto, di 22. */
export const BADGE = { right: 2, top: 0, size: 22 } as const;
/** La frase sopra la prima griglia e la freccia ▼ tra le due (`.difnote`, 12,5 con righe di 1,35), con i colori della riga di `buildDiff`. */
export const NOTE = { ...DIF_NOTE, separator: '#ffe9a8', separatorGlyph: '▼' } as const;

/** Altezza verticale riservata fuori dalle due griglie (inset di sistema, testata, riga info, didascalia, freccia ▼, intervalli). */
export const VERTICAL_CHROME = 320;
/** Minimo lato di una casella (come `sizeFor`). */
const MIN_CELL_WIDTH = 34;

/** La larghezza di una casella: la formula dell'originale più un tetto reale sull'altezza che tiene conto di `CELL.ratio` (1,18) e degli intervalli `GRID_GAP`. */
export function differencesCellWidth(columns: number, rows: number, windowWidth: number, windowHeight: number): number {
  const byOriginal = sizeFor(columns, rows * 2 + 0.9, 260, windowWidth, windowHeight);
  const maxCellHeight = (windowHeight - VERTICAL_CHROME - 2 * (rows - 1) * GRID_GAP) / (2 * rows);
  const byHeight = Math.max(MIN_CELL_WIDTH, Math.floor(maxCellHeight / CELL.ratio));
  return Math.min(byOriginal, byHeight, CELL.maxWidth);
}

/** L'altezza di una casella: `Math.round(cw * 1.18)`. */
export function differencesCellHeight(width: number): number {
  return Math.round(width * CELL.ratio);
}

/** Il disegno dentro la casella: tutto ciò che resta tolto il margine (`.dcell svg { width: 100%; height: 100% }`). */
export function differencesInner(width: number): { width: number; height: number } {
  return { width: width - 2 * CELL.pad, height: differencesCellHeight(width) - 2 * CELL.pad };
}

/**
 * La matrice 4×5 (righe di r, g, b, a; l'ultima colonna è la somma) di `filter: hue-rotate(<gradi>deg) saturate(<s>)`, come la
 * descrive la specifica dei filtri CSS: prima si ruota il colore, poi si satura. Serve a `ColorMatrix` di Skia, che non ha i filtri CSS.
 */
export function hueSaturateMatrix(degrees: number, saturate: number): number[] {
  const cos = Math.cos((degrees * Math.PI) / 180);
  const sin = Math.sin((degrees * Math.PI) / 180);
  const hue = [
    [0.213 + cos * 0.787 - sin * 0.213, 0.715 - cos * 0.715 - sin * 0.715, 0.072 - cos * 0.072 + sin * 0.928],
    [0.213 - cos * 0.213 + sin * 0.143, 0.715 + cos * 0.285 + sin * 0.14, 0.072 - cos * 0.072 - sin * 0.283],
    [0.213 - cos * 0.213 - sin * 0.787, 0.715 - cos * 0.715 + sin * 0.715, 0.072 + cos * 0.928 + sin * 0.072],
  ];
  const s = saturate;
  const sat = [
    [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s],
    [0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s],
    [0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s],
  ];
  const rows = sat.map((row) => [0, 1, 2].map((j) => row[0] * hue[0][j] + row[1] * hue[1][j] + row[2] * hue[2][j]));
  return [...rows[0], 0, 0, ...rows[1], 0, 0, ...rows[2], 0, 0, 0, 0, 0, 1, 0];
}

/** Il colore ruotato delle differenze `hue`. */
export const HUE_MATRIX: readonly number[] = hueSaturateMatrix(HUE_ROTATE_DEGREES, HUE_SATURATE);
