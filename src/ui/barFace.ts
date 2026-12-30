import { boardMetrics, gameColumn } from '../domain/board';
import type { Cell } from '../domain/types';
import { MINI_FACE } from './miniFace';

/** Di quanto le caselle della barra superano la tessera del tavolo: l'opzione le promette «ingrandite». */
export const BAR_SCALE = 1.25;

/**
 * La faccia di una casella della barra: `BAR_SCALE` volte la tessera del tavolo (quella che sta per larghezza), mai sotto le
 * 42 × 54 di `.sbslot`, senza uscire dallo schermo e senza prendere più di un settimo dell'altezza. Si calcola dalla finestra e non
 * dall'area del tavolo, che cambia con l'altezza della barra stessa.
 */
export function barFace(cells: readonly Cell[], windowWidth: number, windowHeight: number, groupSize: number): { w: number; h: number } {
  const tile = boardMetrics(cells, gameColumn(windowWidth, windowHeight).w, Infinity).tw;
  const slots = groupSize === 3 ? 3 : 2;
  const byWidth = (windowWidth - 48 - 6 * slots) / slots; // margini della barra, segno dell'esito e intervalli
  const byHeight = ((windowHeight / 7) * MINI_FACE.w) / MINI_FACE.h;
  const w = Math.round(Math.max(MINI_FACE.w, Math.min(tile * BAR_SCALE, byWidth, byHeight)));
  return { w, h: Math.round((w * MINI_FACE.h) / MINI_FACE.w) };
}
