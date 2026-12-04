import type { Rgb } from '../../domain/missingPiece';
import themes from './legacy-themes.json';

/** I disegni di animali che i rompicapi pescano (`ANIMAL_TYPES` dell'originale, 28): quelli dell'Isola degli animali, senza la stella. */
export const ANIMAL_DESIGNS: readonly number[] = themes.islands.animals;

/**
 * Il colore dominante di ogni animale (`domColor` dell'originale): il colore a 6 cifre che compare più volte nel disegno,
 * senza il contorno `#3a2a3d` e senza i quasi bianchi. Il Pezzo mancante lo usa per dare risposte sbagliate di colore diverso.
 * Calcolato dai disegni in `assets/tiles/`; il test lo ricalcola.
 */
export const ANIMAL_COLORS: Readonly<Record<number, Rgb>> = {
  0: [255, 184, 107],
  1: [168, 104, 58],
  2: [255, 179, 198],
  3: [90, 45, 26],
  4: [43, 43, 51],
  5: [127, 211, 107],
  6: [255, 165, 58],
  7: [154, 98, 56],
  8: [43, 111, 214],
  9: [255, 159, 184],
  10: [185, 190, 201],
  11: [233, 210, 255],
  16: [255, 210, 42],
  17: [217, 138, 53],
  18: [138, 90, 58],
  19: [255, 182, 200],
  20: [140, 90, 48],
  21: [191, 227, 255],
  30: [240, 160, 80],
  31: [111, 122, 138],
  32: [43, 43, 51],
  33: [212, 154, 69],
  34: [122, 90, 72],
  35: [255, 143, 176],
  36: [255, 243, 226],
  37: [229, 57, 53],
  38: [126, 87, 194],
  39: [255, 224, 102],
};
