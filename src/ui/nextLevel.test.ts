import { campaignLevelById } from '../infrastructure/content/campaignLevels';
import { legacyIslands } from '../infrastructure/content/legacyIslands';
import { introFor } from './intros';
import { nextLevelInIsland } from './nextLevel';

const island = (levelIds: number[]) => ({ id: 'prologue', levelIds, gift: 0 }) as const;

test('il livello dopo nella stessa isola', () => {
  const [first, second] = legacyIslands[0].levelIds;
  expect(nextLevelInIsland(first, legacyIslands)).toBe(second);
});

test('all\'ultimo livello di ogni isola non ce n\'è uno: si torna alla mappa', () => {
  for (const { levelIds } of legacyIslands) expect(nextLevelInIsland(levelIds[levelIds.length - 1], legacyIslands)).toBeNull();
});

test('un livello fuori dalle isole (la sala dei Tris) non ha un successivo', () => {
  expect(nextLevelInIsland(1, [island([2, 3])])).toBeNull();
  expect(nextLevelInIsland(999_999, legacyIslands)).toBeNull();
});

test('se il successivo va prima spiegato (un Tris) parte dalla mappa', () => {
  const tris = Array.from({ length: 100 }, (_, i) => i + 1).find((id) => {
    const level = campaignLevelById(id);
    return level !== undefined && introFor(level) !== null;
  })!;
  expect(tris).toBeDefined();
  expect(nextLevelInIsland(1, [island([1, tris])])).toBeNull();
});
