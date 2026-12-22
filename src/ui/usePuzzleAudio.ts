import { useEffect, useMemo, useRef } from 'react';
import { getSoundService, type SoundService } from '../infrastructure/audio/soundService';
import type { PuzzlePhase } from './usePuzzleSession';

/** `SND.match(1)` dell'originale: il secondo tono della scala della combo (`match_1`). */
export const PUZZLE_MATCH_STEP = 1;

export type PuzzleAudio = {
  /** Una carta girata, una casella scelta, un pezzo mosso o un aiuto dato (`SND.select()`); con `haptic` falso non vibra. */
  select: (haptic?: boolean) => void;
  /** Una risposta o una coppia giusta (`SND.match(1)`). */
  match: () => void;
  /** Una risposta o una mossa sbagliata, o niente aiuti (`SND.blocked()`), con la vibrazione di avvertimento. */
  blocked: () => void;
  /** Una mossa annullata (`SND.undo()`), con la stessa vibrazione leggera che ha l'annulla della partita. */
  undo: () => void;
};

/** I suoni dei rompicapi con le loro vibrazioni, su un servizio audio: lo usa anche chi non è dentro una partita (la scheda «Giochi»). */
export function createPuzzleAudio(service: SoundService): PuzzleAudio {
  return {
    select: (haptic = true) => {
      service.play('select');
      if (haptic) service.haptic('light');
    },
    match: () => {
      service.playMatch(PUZZLE_MATCH_STEP);
      service.haptic('light');
    },
    blocked: () => {
      service.play('blocked');
      service.haptic('warning');
    },
    undo: () => {
      service.play('undo');
      service.haptic('light');
    },
  };
}

/**
 * Suoni e vibrazioni dei rompicapi, quelli di `SND` dell'originale: `start` quando la partita parte (pagata la ✨), poi
 * `select`, `match`, `blocked` e `undo` chiamati dalla schermata. Se suono o vibrazione sono spenti nelle Impostazioni, ci pensa il servizio.
 */
export function usePuzzleAudio(phase: PuzzlePhase, service: SoundService = getSoundService()): PuzzleAudio {
  const started = useRef(false);

  useEffect(() => {
    if (phase !== 'playing' || started.current) return;
    started.current = true;
    service.play('start');
  }, [phase, service]);

  return useMemo(() => createPuzzleAudio(service), [service]);
}
