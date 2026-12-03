import { useState } from 'react';
import { cardAlbum } from './albumView';
import { NewCardDialog } from './NewCardDialog';

/** Le carte nuove di una vittoria, una finestra per ogni carta: si passa alla successiva con «Evviva!». Salta gli id sconosciuti. */
export function NewCardQueue({ cards }: { cards: readonly string[] }) {
  const [shown, setShown] = useState(0);
  const id = cards.filter((card) => cardAlbum(card) !== undefined)[shown];
  if (id === undefined) return null;
  return <NewCardDialog key={id} cardId={id} onClose={() => setShown((n) => n + 1)} testID="new-card" />;
}
