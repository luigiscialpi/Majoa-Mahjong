import { useCallback, useEffect, useRef, useState } from 'react';

/** Quanto resta un messaggio se non si dice (`ms||2800` di `puzMsg`). */
export const MESSAGE_MS = 2800;

/**
 * Il messaggio sotto la riga dell'aiuto (`puzMsg` dell'originale): un solo messaggio alla volta, che sparisce dopo qualche secondo;
 * uno nuovo sostituisce quello di prima e ne rimette il tempo; `clear` lo toglie subito.
 */
export function useTimedMessage() {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setMessage(null);
  }, []);

  const show = useCallback((text: string, ms: number = MESSAGE_MS) => {
    if (timer.current) clearTimeout(timer.current);
    setMessage(text);
    timer.current = setTimeout(() => {
      timer.current = null;
      setMessage(null);
    }, ms);
  }, []);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return { message, show, clear };
}
