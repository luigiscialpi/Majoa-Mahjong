import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Un'indicazione che si accende e si spegne da sola: `flash()` la accende per `ms` millisecondi da quest'ultima chiamata (un'altra
 * chiamata rimette il tempo a `ms`) e uscendo dalla schermata il tempo si annulla.
 */
export function useTimedFlag(ms: number): readonly [boolean, () => void] {
  const [on, setOn] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const flash = useCallback(() => {
    setOn(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOn(false), ms);
  }, [ms]);

  return [on, flash];
}
