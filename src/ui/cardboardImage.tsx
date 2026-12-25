import { useEffect, useState } from 'react';
import { PixelRatio } from 'react-native';
import { Group, ImageFormat, LinearGradient, RoundedRect, drawAsImage, vec } from '@shopify/react-native-skia';
import { gradientPoints } from './cardboardStyle';

export type CardboardSpec = {
  width: number;
  height: number;
  radius: number;
  from: string;
  to: string;
  angle: number;
};

/** Una sola immagine per misura e colori, non un canvas Skia per riquadro (`docs/rendering.md`). */
const cache = new Map<string, Promise<string | null>>();
/** Copia sincrona degli URI già pronti: evita un render extra con effetto quando più carte riusano lo stesso gradiente. */
const resolvedCache = new Map<string, string>();
const round = (n: number) => Math.round(n * 100) / 100;
export const cardboardKey = (s: CardboardSpec) => [round(s.width), round(s.height), s.radius, s.from, s.to, s.angle].join('|');

/**
 * Il fondo sfumato di un riquadro, come immagine PNG (`data:`) alla risoluzione dello schermo. `null` se non si riesce a
 * disegnarlo: l'errore va nel log (`[cardboard]`) e non resta in cache, così la richiesta dopo riprova.
 */
export function loadCardboardUri(spec: CardboardSpec): Promise<string | null> {
  const key = cardboardKey(spec);
  const ready = resolvedCache.get(key);
  if (ready) return Promise.resolve(ready);
  let loading = cache.get(key);
  if (!loading) {
    loading = (async () => {
      try {
        const dpr = PixelRatio.get();
        const { start, end } = gradientPoints(spec.width, spec.height, spec.angle);
        const node = (
          <Group transform={[{ scale: dpr }]}>
            <RoundedRect x={0} y={0} width={spec.width} height={spec.height} r={spec.radius}>
              <LinearGradient start={vec(start.x, start.y)} end={vec(end.x, end.y)} colors={[spec.from, spec.to]} />
            </RoundedRect>
          </Group>
        );
        const image = await drawAsImage(node, { width: Math.ceil(spec.width * dpr), height: Math.ceil(spec.height * dpr) });
        if (!image) {
          console.warn(`[cardboard] drawAsImage non ha dato l'immagine (${key})`);
          return null;
        }
        const uri = `data:image/png;base64,${image.encodeToBase64(ImageFormat.PNG, 100)}`;
        resolvedCache.set(key, uri);
        return uri;
      } catch (error) {
        console.warn(`[cardboard] disegno fallito (${key}): ${error instanceof Error ? error.message : String(error)}`);
        return null;
      }
    })();
    cache.set(key, loading);
    void loading.then((uri) => {
      if (uri === null && cache.get(key) === loading) cache.delete(key);
    });
  }
  return loading;
}

/**
 * L'immagine del fondo, o `null` finché non è pronta (e se non si riesce a disegnarla). Mai quella di una misura di prima.
 * Con `enabled` falso non disegna niente e dà `null`: serve ai riquadri a tinta unita, che non hanno un gradiente.
 */
export function useCardboardUri(spec: CardboardSpec, enabled = true): string | null {
  const key = cardboardKey(spec);
  const cached = enabled ? (resolvedCache.get(key) ?? null) : null;
  const [loaded, setLoaded] = useState<{ key: string; uri: string | null } | null>(cached ? { key, uri: cached } : null);
  const { width, height, radius, from, to, angle } = spec;

  useEffect(() => {
    if (!enabled || resolvedCache.has(key)) return;
    let cancelled = false;
    void loadCardboardUri({ width, height, radius, from, to, angle }).then((uri) => {
      if (!cancelled) setLoaded({ key, uri });
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, key, width, height, radius, from, to, angle]);

  if (!enabled) return null;
  if (cached) return cached;
  return loaded?.key === key ? loaded.uri : null;
}
