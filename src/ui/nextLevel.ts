import type { IslandInfo } from '../domain/progress';
import { campaignLevelById } from '../infrastructure/content/campaignLevels';
import { introFor } from './intros';

/**
 * Il livello che il pulsante «Livello N ▶» della vittoria avvia: quello dopo, nella stessa isola. `null` a fine isola (si torna
 * alla mappa, come nell'originale), per un livello fuori dalle isole e se il successivo va prima spiegato: quello parte dalla mappa.
 * Vinto un livello, il successivo della stessa isola è sbloccato per regola.
 */
export function nextLevelInIsland(levelId: number, islands: readonly IslandInfo[]): number | null {
  const island = islands.find((i) => i.levelIds.includes(levelId));
  const next = island?.levelIds[island.levelIds.indexOf(levelId) + 1];
  const level = next === undefined ? undefined : campaignLevelById(next);
  return level && introFor(level) === null ? level.id : null;
}
