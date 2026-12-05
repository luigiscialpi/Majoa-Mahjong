import { useCallback, useState } from 'react';
import { PUZZLE_HINTS } from '../domain/puzzles';
import { useTranslation } from '../infrastructure/i18n';
import type { PuzzleAudio } from './usePuzzleAudio';

/**
 * Il messaggio e il suono dell'Aiuto, uguali in tutti i rompicapi (`puzAid` dell'originale): se l'aiuto è stato dato, il suo
 * messaggio e `select`; se non ce ne sono più, «Non ci sono più aiuti» e `blocked`; se non c'era niente da fare, niente.
 */
export function usePuzzleHint(audio: PuzzleAudio) {
  const { t } = useTranslation();
  const [note, setNote] = useState<string | null>(null);

  /** `message` è il testo dell'aiuto dato (`null` se il gioco non l'ha dato); `hintsUsed` gli aiuti già usati prima di questo. */
  const report = useCallback(
    (message: string | null, hintsUsed: number) => {
      if (message !== null) {
        audio.select();
        setNote(message);
      } else if (hintsUsed >= PUZZLE_HINTS) {
        audio.blocked();
        setNote(t('aidNone'));
      }
    },
    [audio, t],
  );

  return { note, report };
}
