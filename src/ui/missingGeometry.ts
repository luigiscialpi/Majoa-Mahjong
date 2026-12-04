import { SVG_HEIGHT, SVG_WIDTH } from './slidingGeometry';

/** Il quadrato tolto, nel disegno di 60×80: angolo in alto a sinistra e lato (come `MissingQuestion`). */
export type MissingSquare = { readonly x: number; readonly y: number; readonly size: number };

/** Il buco del disegno grande nell'originale: angoli di 3 unità, bordo tratteggiato di 1,4 (3 di tratto e 2 di vuoto), «?» di 16. */
export const HOLE_RADIUS = 3;
export const HOLE_STROKE = 1.4;
export const HOLE_DASH: readonly [number, number] = [3, 2];
export const MARK_FONT_SIZE = 16;

export type DrawingLayout = {
  /** L'altezza del disegno intero (60×80). */
  height: number;
  /** Il quadrato tolto, in dp. */
  hole: { x: number; y: number; size: number };
  radius: number;
  strokeWidth: number;
  dash: readonly [number, number];
  /** Corpo del «?» da centrare nel buco. */
  fontSize: number;
};

/** Il disegno grande disegnato largo `width` dp: tutte le misure dell'originale, in unità del disegno, scalate di `width / 60`. */
export function drawingLayout(square: MissingSquare, width: number): DrawingLayout {
  const k = width / SVG_WIDTH;
  return {
    height: SVG_HEIGHT * k,
    hole: { x: square.x * k, y: square.y * k, size: square.size * k },
    radius: HOLE_RADIUS * k,
    strokeWidth: HOLE_STROKE * k,
    dash: [HOLE_DASH[0] * k, HOLE_DASH[1] * k],
    fontSize: MARK_FONT_SIZE * k,
  };
}

export type OptionLayout = {
  /** Dove mettere l'angolo in alto a sinistra dell'SVG intero, perché l'angolo del quadrato tolto cada in (0, 0). */
  origin: { x: number; y: number };
  /** Le dimensioni a cui si disegna l'SVG intero. */
  svg: { width: number; height: number };
};

/**
 * Come disegnare una risposta in un quadrato di lato `side`: l'SVG intero ingrandito perché il quadrato tolto riempia `side`
 * e spostato perché ne resti dentro solo quella parte (il `viewBox` «x y size size» dell'originale); fuori si ritaglia.
 */
export function optionLayout(square: MissingSquare, side: number): OptionLayout {
  const k = side / square.size;
  return { origin: { x: -square.x * k, y: -square.y * k }, svg: { width: SVG_WIDTH * k, height: SVG_HEIGHT * k } };
}
