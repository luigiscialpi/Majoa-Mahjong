/** Il disegno di un animale occupa un quadrato di 58 unità dentro il riquadro 60×80 dell'SVG (`viewBox="1 11 58 58"` dell'originale). */
export const ART_SIZE = 58;
export const ART_X = 1;
export const ART_Y = 11;
export const SVG_WIDTH = 60;
export const SVG_HEIGHT = 80;

export type PieceLayout = {
  /** Il riquadro in cui si ritaglia il pezzo, con lo spazio tra i pezzi (`gap`). */
  clip: { x: number; y: number; width: number; height: number };
  /** Dove si mette l'angolo in alto a sinistra dell'SVG intero, perché il pezzo cada nella sua casella. */
  origin: { x: number; y: number };
  /** Le dimensioni a cui si disegna l'SVG intero. */
  svg: { width: number; height: number };
};

/**
 * Come disegnare il pezzo `piece` quando sta nella casella `cell` di una tavola `columns × rows` di lato `size`: si disegna l'SVG
 * intero, ingrandito perché le 58 unità del disegno riempiano `size`, spostato in modo che la porzione del pezzo (colonna
 * `piece % columns`, riga `⌊piece / columns⌋`) cada sulla casella, e ritagliato sulla casella.
 */
export function pieceLayout(piece: number, cell: number, columns: number, rows: number, size: number, gap: number): PieceLayout {
  const cellW = size / columns;
  const cellH = size / rows;
  const k = size / ART_SIZE;
  const x = (cell % columns) * cellW;
  const y = Math.floor(cell / columns) * cellH;
  const col = piece % columns;
  const row = Math.floor(piece / columns);
  return {
    clip: { x: x + gap / 2, y: y + gap / 2, width: cellW - gap, height: cellH - gap },
    origin: { x: x - ART_X * k - col * cellW, y: y - ART_Y * k - row * cellH },
    svg: { width: SVG_WIDTH * k, height: SVG_HEIGHT * k },
  };
}

/** Il fondo di cartone dello scorrevole, come nell'originale: `.slg` (intervallo di 4), `.slc` (raggio 8), `.slc.blank`, `.slprev svg` (raggio 12, margine 2). */
export const SLIDING_GAP = 4;
export const CARD_RADIUS = 8;
/** Di quanto sporge in basso l'ombra piena di ogni cartolina e del modello (`box-shadow: 0 3px 0`). */
export const CARD_SHADOW = 3;
export const MODEL_RADIUS = 12;
export const MODEL_PAD = 2;
/** La casella vuota: un riquadro scuro, senza gradiente e senza ombra. */
export const BLANK_COLOR = 'rgba(0,0,0,0.28)';

export type SlidingCard = {
  cell: number;
  piece: number;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Casella vuota: si disegna scura e senza ombra. */
  blank: boolean;
};

/** Una cartolina per casella: il riquadro del ritaglio di `pieceLayout`, con la casella vuota segnata (a meno che si disegni anche lei). */
export function slidingCards(board: readonly number[], columns: number, rows: number, size: number, gap: number, drawBlank: boolean): SlidingCard[] {
  const blankPiece = columns * rows - 1;
  return board.map((piece, cell) => {
    const { clip } = pieceLayout(piece, cell, columns, rows, size, gap);
    return { cell, piece, ...clip, blank: piece === blankPiece && !drawBlank };
  });
}

/** Il canvas: il modello (`gap` 0) ha un margine di 2 intorno al disegno; in tutti e due i casi sotto c'è lo spazio per l'ombra. */
export function canvasSize(size: number, model: boolean): { width: number; height: number; pad: number } {
  const pad = model ? MODEL_PAD : 0;
  return { width: size + 2 * pad, height: size + 2 * pad + CARD_SHADOW, pad };
}
