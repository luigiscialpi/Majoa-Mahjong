import { boardMetrics, gameColumn } from '../domain/board';
import { legacyLevels, toSpec } from '../infrastructure/content/legacyLevels';
import { barFace, BAR_SCALE } from './barFace';
import { MINI_FACE } from './miniFace';

const cellsOf = (i: number) => toSpec(legacyLevels[i], {}).cells;
const PHONES = [[360, 800], [411, 891], [600, 960]] as const;

test.each(PHONES)('su %i × %i le caselle non sono mai più piccole di quelle di `.sbslot` né escono dallo schermo', (w, h) => {
  for (let i = 0; i < 100; i += 7) {
    for (const group of [2, 3]) {
      const face = barFace(cellsOf(i), w, h, group);
      expect(face.w).toBeGreaterThanOrEqual(MINI_FACE.w);
      expect(group * (face.w + 6) + 48).toBeLessThanOrEqual(w);
      expect(face.h).toBeLessThanOrEqual(Math.round(h / 7) + 1);
      expect(face.h).toBe(Math.round((face.w * MINI_FACE.h) / MINI_FACE.w));
    }
  }
});

test('su un telefono comune la casella è più grande della tessera del tavolo (1,25 volte dove ci sta)', () => {
  let exact = 0;
  for (let i = 0; i < 100; i++) {
    const tile = boardMetrics(cellsOf(i), gameColumn(411, 891).w, Infinity).tw;
    const face = barFace(cellsOf(i), 411, 891, 2);
    expect(face.w).toBeGreaterThan(tile);
    if (face.w === Math.round(tile * BAR_SCALE)) exact++;
  }
  expect(exact).toBeGreaterThan(70);
});
