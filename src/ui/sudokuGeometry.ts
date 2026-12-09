/** Misure della griglia e dei tasti del Sudoku (nostre: l'originale usa `gap:4px`, caselle quadrate e tasti di 64 × 72). */
export const GAP = 6;
/** Spazio in più tra un quadrato 2×2 e l'altro. */
export const SQUARE_GAP = 8;
export const SIDE = 16;
/** Rapporto altezza/larghezza della casella: quello della faccia della miniatura (54/42). */
export const CELL_RATIO = 54 / 42;
export const MAX_CELL = 80;
export const PICK_W = 52;

/** Il cartone e i colori del Sudoku, come nell'originale: `.sgrid`, `.scell`, `.scell.fixed`, `.sel`, `.err`, `.spal button` e `.era`. */
export const PANEL_PAD = 6;
export const PANEL_RADIUS = 14;
export const PANEL_SHADOW = 5;
export const CELL_RADIUS = 8;
/** Margine tra il bordo della casella o del tasto e il disegno. */
export const CELL_PAD = 2;
export const PICK_RADIUS = 14;
export const PICK_SHADOW = 4;
export const RING_WIDTH = 1.5;
export const MARK_WIDTH = 4;
export const ERASE_SIZE = 26;
export const SUDOKU_COLORS = {
  panel: '#fff7dd',
  cell: '#fffdf3',
  fixed: '#f1e5c0',
  ring: '#c9b98a',
  selected: '#ff9a2e',
  wrong: '#ff5252',
  erase: '#7a5a20',
} as const;

export type SudokuLayout = {
  cellW: number;
  cellH: number;
  pickW: number;
  pickH: number;
  /** La griglia 4×4 con gli intervalli, senza il margine del pannello. */
  gridW: number;
  gridH: number;
  /** Il pannello di cartone: la griglia più il margine di 6 per lato. */
  panelW: number;
  panelH: number;
};

/** Le misure per uno schermo largo `windowWidth`: la casella si stringe finché il pannello sta dentro i margini dello schermo. */
export function sudokuLayout(windowWidth: number): SudokuLayout {
  const cellW = Math.min(MAX_CELL, Math.floor((windowWidth - 2 * SIDE - 2 * PANEL_PAD - 3 * GAP - SQUARE_GAP) / 4));
  const cellH = Math.round(cellW * CELL_RATIO);
  const gridW = 4 * cellW + 3 * GAP + SQUARE_GAP;
  const gridH = 4 * cellH + 3 * GAP + SQUARE_GAP;
  return { cellW, cellH, pickW: PICK_W, pickH: Math.round(PICK_W * CELL_RATIO), gridW, gridH, panelW: gridW + 2 * PANEL_PAD, panelH: gridH + 2 * PANEL_PAD };
}

/** L'anello interno di una casella: sottile e beige di solito, di 4 arancione se scelta, di 4 rosso se sbagliata (l'errore vince). */
export function cellRing(selected: boolean, wrong: boolean): { width: number; color: string } {
  if (wrong) return { width: MARK_WIDTH, color: SUDOKU_COLORS.wrong };
  if (selected) return { width: MARK_WIDTH, color: SUDOKU_COLORS.selected };
  return { width: RING_WIDTH, color: SUDOKU_COLORS.ring };
}
