import { MINI_FACE } from './miniFace';
import { useEffect, useState } from 'react';
import { Image, PixelRatio, StyleSheet, View } from 'react-native';
import { ColorMatrix, Group, ImageFormat, ImageSVG, Paint, drawAsImage, matchFont, rect as clipRect, type SkFont, type SkSVG } from '@shopify/react-native-skia';
import type { Palette } from '../infrastructure/content/legacyThemes';
import type { BarSlot } from './selectionBarView';
import { StaticTile, designBox } from './tile';

export { MINI_FACE };

export const MINI_PAD = 6;
/** Una miniatura piccola (`.sbrec .mt`, riga 200: 24×31) è la stessa immagine ridotta, con lo stesso rapporto. */
export const MINI_RECENT = { w: 24, h: 31 } as const;

const cache = new Map<string, Promise<string | null>>();
/** La misura di una miniatura piatta e, se serve, la matrice 4×5 di un filtro di colore (il `filter` CSS dell'originale). */
type FlatSize = { w: number; h: number; matrix?: readonly number[] };
/** La faccia da disegnare: quella di `.sbslot`, o la misura chiesta se è più grande (la barra ingrandita non sgrana). */
type Face = { readonly w: number; readonly h: number };
const faceFor = (width: number, height: number): Face => (width > MINI_FACE.w ? { w: width, h: height } : MINI_FACE);
const miniKey = (slot: BarSlot, palette: Palette, flat?: FlatSize, face: Face = MINI_FACE) =>
  flat ? `flat|${slot}|${Math.ceil(flat.w)}x${Math.ceil(flat.h)}${flat.matrix ? `|${flat.matrix.map((v) => v.toFixed(4)).join(',')}` : ''}` : `${slot}|${palette[3]}|${palette[4]}${face === MINI_FACE ? '' : `|${Math.ceil(face.w)}x${Math.ceil(face.h)}`}`;

function markFont(width: number): SkFont | null {
  try {
    return matchFont({ fontFamily: 'sans-serif', fontSize: Math.max(12, width * 0.6), fontWeight: 'bold' });
  } catch {
    return null;
  }
}

/**
 * La miniatura come immagine PNG (URI di dati), disegnata una volta sola per disegno e tavolozza con la stessa `StaticTile`
 * della tavola, quindi con lo stesso corpo, la stessa faccia nascosta o nebbiosa: un `<Image>` non costa una superficie GPU
 * per casella (`docs/rendering.md`). `null` se manca il disegno o non si disegna: la casella allora resta crema.
 */
export function loadMiniTileUri(slot: BarSlot, svg: SkSVG | null, palette: Palette, flat?: FlatSize, face: Face = MINI_FACE): Promise<string | null> {
  if (typeof slot === 'number' && !svg) return Promise.resolve(null); // il disegno non è (ancora) caricato: niente in cache
  const key = miniKey(slot, palette, flat, face);
  let loading = cache.get(key);
  if (!loading) {
    loading = (async () => {
      try {
        const dpr = PixelRatio.get();
        const pad = (MINI_PAD * face.w) / MINI_FACE.w;
        const w = flat ? flat.w : face.w + pad;
        const h = flat ? flat.h : face.h + pad;
        const size = { width: Math.ceil(w * dpr), height: Math.ceil(h * dpr) };
        const node = flat ? (
          (() => {
            const box = designBox(0, 0, flat.w, flat.h);
            return (
              <Group transform={[{ scale: dpr }]}>
                <Group clip={clipRect(box.x, box.y, box.width, box.height)}>
                  <Group transform={[{ translateX: box.x }, { translateY: box.y }]}>
                    {flat.matrix ? (
                      <Group layer={<Paint><ColorMatrix matrix={[...flat.matrix]} /></Paint>}>
                        <ImageSVG svg={svg} width={box.width} height={box.height} />
                      </Group>
                    ) : (
                      <ImageSVG svg={svg} width={box.width} height={box.height} />
                    )}
                  </Group>
                </Group>
              </Group>
            );
          })()
        ) : (
          <Group transform={[{ scale: dpr }]}>
            <StaticTile
              rect={{ x: 0, y: 0, w: face.w, h: face.h }}
              radius={(MINI_FACE.radius * face.w) / MINI_FACE.w}
              svg={svg}
              shadow={false}
              body={null}
              palette={palette}
              status={{ locked: slot === 'locked', fog: slot === 'fog', gold: false, match: false }}
              font={markFont(face.w)}
            />
          </Group>
        );
        const image = await drawAsImage(node, size);
        return image ? `data:image/png;base64,${image.encodeToBase64(ImageFormat.PNG, 100)}` : null;
      } catch {
        return null;
      }
    })();
    cache.set(key, loading);
  }
  return loading;
}

/** La miniatura di una casella, oppure `null` finché non è pronta: un'immagine di una casella di prima non si mostra mai al suo posto. */
function useMiniTileUri(slot: BarSlot, svgs: readonly (SkSVG | null)[], palette: Palette, flat?: FlatSize, face: Face = MINI_FACE): string | null {
  const [loaded, setLoaded] = useState<{ key: string; uri: string | null } | null>(null);
  const svg = typeof slot === 'number' ? (svgs[slot] ?? null) : null;
  const key = miniKey(slot, palette, flat, face);
  const faceW = face.w;
  const faceH = face.h;
  const fw = flat?.w;
  const fh = flat?.h;
  const matrix = flat?.matrix;
  useEffect(() => {
    let cancelled = false;
    loadMiniTileUri(slot, svg, palette, fw !== undefined && fh !== undefined ? { w: fw, h: fh, matrix } : undefined, faceFor(faceW, faceH)).then((uri) => {
      if (!cancelled) setLoaded({ key, uri });
    });
    return () => {
      cancelled = true;
    };
  }, [slot, svg, palette, key, fw, fh, matrix, faceW, faceH]);
  return loaded?.key === key ? loaded.uri : null;
}

type MiniTileProps = { slot: BarSlot; svgs: readonly (SkSVG | null)[]; palette: Palette; width: number; height: number; flat?: boolean; /** Con `flat`: la matrice di un filtro di colore da applicare al disegno. */ colorMatrix?: readonly number[]; testID?: string };

/** Una tessera in miniatura; decorativa (il nome è nel testo della barra). Con `flat` disegna solo il vettore centrato senza corpo 3D. */
export function MiniTile({ slot, svgs, palette, width, height, flat, colorMatrix, testID }: MiniTileProps) {
  const uri = useMiniTileUri(slot, svgs, palette, flat ? { w: width, h: height, matrix: colorMatrix } : undefined, flat ? MINI_FACE : faceFor(width, height));
  const k = width / MINI_FACE.w;
  const imgW = flat ? width : (MINI_FACE.w + MINI_PAD) * k;
  const imgH = flat ? height : (MINI_FACE.h + MINI_PAD) * k;
  return (
    <View style={{ width, height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID={testID}>
      {uri ? <Image source={{ uri }} style={[styles.image, { width: imgW, height: imgH }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ image: { position: 'absolute', left: 0, top: 0 } });
