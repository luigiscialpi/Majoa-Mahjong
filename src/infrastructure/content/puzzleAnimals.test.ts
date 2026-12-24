/** @jest-environment node */
import { MISSING_OPTIONS, colorDistance, createMissing, type Rgb } from '../../domain/missingPiece';
import { PUZZLE_DIFFICULTIES } from '../../domain/puzzles';
import { ANIMAL_COLORS, ANIMAL_DESIGNS } from './puzzleAnimals';

const ORIGINAL_HTML = 'reference/majoa-originale/Majoa Mahjong.html'; // percorso dalla radice del progetto
// Modulo di Node senza tipi nel progetto (`tsconfig.json` ha solo `jest`): `requireActual` lo restituisce come `any`.
const { readFileSync } = jest.requireActual('node:fs') as { readFileSync(path: string, encoding: 'utf8'): string };
const html = readFileSync(ORIGINAL_HTML, 'utf8');

function rgb(hex: string): Rgb {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

/** `domColor` dell'originale: il colore a 6 cifre più frequente nel disegno, senza il contorno e senza i quasi bianchi (a parità vince il primo). */
function dominantColor(svg: string): Rgb {
  const counts = new Map<string, number>();
  let best = '#888888';
  let bestCount = 0;
  for (const raw of svg.match(/#[0-9a-fA-F]{6}/g) ?? []) {
    const color = raw.toLowerCase();
    const [r, g, b] = rgb(color);
    if (color === '#3a2a3d' || (r > 235 && g > 235 && b > 235)) continue;
    const count = (counts.get(color) ?? 0) + 1;
    counts.set(color, count);
    if (count > bestCount) {
      bestCount = count;
      best = color;
    }
  }
  return rgb(best);
}

describe('animali dei rompicapi', () => {
  test('sono i 28 disegni di ANIMAL_TYPES dell\'originale', () => {
    const original = JSON.parse(/var ANIMAL_TYPES=(\[[\d,]*\]);/.exec(html)?.[1] ?? 'null') as number[];
    expect(original).toHaveLength(28);
    expect(ANIMAL_DESIGNS).toEqual(original);
  });

  test('i colori dominanti sono quelli dei disegni in assets/tiles', () => {
    expect(Object.keys(ANIMAL_COLORS).map(Number)).toEqual([...ANIMAL_DESIGNS].sort((a, b) => a - b));
    for (const design of ANIMAL_DESIGNS) {
      const svg = readFileSync(`assets/tiles/${String(design).padStart(3, '0')}.svg`, 'utf8');
      expect(ANIMAL_COLORS[design]).toEqual(dominantColor(svg));
    }
  });

  test('con i colori veri, in Facile le risposte distano sempre almeno 80 (in Medio/Difficile i distrattori sono più simili)', () => {
    for (const difficulty of PUZZLE_DIFFICULTIES) {
      for (let seed = 1; seed <= 300; seed++) {
        for (const q of createMissing(difficulty, ANIMAL_DESIGNS, ANIMAL_COLORS, seed).questions) {
          expect(q.options).toHaveLength(MISSING_OPTIONS[difficulty]);
          if (difficulty !== 'easy') continue;
          for (let a = 0; a < q.options.length; a++) {
            for (let b = a + 1; b < q.options.length; b++) {
              expect(colorDistance(ANIMAL_COLORS[q.options[a]], ANIMAL_COLORS[q.options[b]])).toBeGreaterThanOrEqual(80);
            }
          }
        }
      }
    }
  });
});
