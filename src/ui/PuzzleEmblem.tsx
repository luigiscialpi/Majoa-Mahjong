import { Image, StyleSheet, View } from 'react-native';
import { ImageFormat, PaintStyle, Skia, StrokeCap, StrokeJoin } from '@shopify/react-native-skia';
import type { PuzzleId } from '../domain/puzzles';

/** Colori del medaglione di ciascun rompicapo (armonia smeraldo/oro della mappa). */
export const PUZZLE_ACCENTS: Readonly<Record<PuzzleId, { bg: string; border: string; fg: string }>> = {
  memory: { bg: '#2e2a5c', border: '#8f84e8', fg: '#e9e5ff' },
  missingPiece: { bg: '#5a3a18', border: '#e8a848', fg: '#fff1d6' },
  sudoku: { bg: '#164549', border: '#4cc0c8', fg: '#dcfbff' },
  sliding: { bg: '#562f26', border: '#e08266', fg: '#ffe7e0' },
  maze: { bg: '#1c4730', border: '#5ec985', fg: '#defce8' },
  differences: { bg: '#57243b', border: '#e675a6', fg: '#ffe3ef' },
  jars: { bg: '#1b3e5c', border: '#66b2eb', fg: '#e0f1ff' },
  links: { bg: '#42265a', border: '#b882e8', fg: '#f3e5ff' },
  wordSearch: { bg: '#1e463a', border: '#6ed4aa', fg: '#e0fff2' },
  dots: { bg: '#383240', border: '#9c92a8', fg: '#d6d0de' },
};

/** Percorsi vettoriali essenziali (viewBox 24×24) per i 10 rompicapi. */
const EMBLEM_SVGS: Readonly<Record<PuzzleId, string>> = {
  // Due carte sovrapposte
  memory: 'M4 6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6ZM15 8h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2',
  // Tessera con quadrato mancante
  missingPiece: 'M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6ZM12 12h6v6h-6v-6Z',
  // Griglia 2×2 sudoku
  sudoku: 'M4 4h16v16H4V4ZM12 4v16M4 12h16M7 8h2M15 16h2',
  // Tasselli scorrevoli
  sliding: 'M4 4h6v6H4V4ZM14 4h6v6h-6V4ZM4 14h6v6H4v-6ZM13 17h6m-2-2 2 2-2 2',
  // Percorso a labirinto
  maze: 'M4 4h16v16H4V4ZM4 10h6V4M14 4v6h6M8 20v-6h8v6M12 10v4',
  // Due cerchi / lente di confronto
  differences: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM20 20l-4.6-4.6M10.5 7.5v6M7.5 10.5h6',
  // Barattolo con sfere
  jars: 'M8 4h8v2H8V4ZM7 6h10l1 3v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V9l1-3ZM9 15h6M9.5 11.5h5',
  // Due nodi collegati da un arco
  links: 'M6 9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM18 20a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM8.5 6.5H13a2 2 0 0 1 2 2V15.5a2 2 0 0 0 2 2',
  // Griglia e diagonale cerca parole
  wordSearch: 'M5 5h14v14H5V5ZM5 9.67h14M5 14.33h14M9.67 5v14M14.33 5v14M6.5 6.5l11 11',
  // Costellazione di puntini collegati
  dots: 'M5 17a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM10 8a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM19 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM16 19a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM6 14.5 9.2 8M11.5 6.8l6 .9M18.3 10l-1.8 6',
};

const uriCache = new Map<string, string>();

function getEmblemUri(id: PuzzleId, size: number, color: string): string | null {
  const key = `${id}:${size}:${color}`;
  const hit = uriCache.get(key);
  if (hit) return hit;
  try {
    const path = Skia.Path.MakeFromSVGString(EMBLEM_SVGS[id]);
    if (!path) return null;
    const scale = 2;
    const px = Math.round(size * scale);
    const surface = Skia.Surface.MakeOffscreen(px, px);
    if (!surface) return null;
    const canvas = surface.getCanvas();
    canvas.scale(px / 24, px / 24);
    const paint = Skia.Paint();
    paint.setAntiAlias(true);
    paint.setStyle(PaintStyle.Stroke);
    paint.setStrokeWidth(1.9);
    paint.setStrokeCap(StrokeCap.Round);
    paint.setStrokeJoin(StrokeJoin.Round);
    paint.setColor(Skia.Color(color));
    canvas.drawPath(path, paint);
    surface.flush();
    const img = surface.makeImageSnapshot();
    const uri = `data:image/png;base64,${img.encodeToBase64(ImageFormat.PNG, 100)}`;
    uriCache.set(key, uri);
    return uri;
  } catch {
    return null;
  }
}

/** Medaglione vettoriale offscreen per identificare a colpo d'occhio ogni rompicapo. */
export function PuzzleEmblem({ id, size = 44, muted = false }: { id: PuzzleId; size?: number; muted?: boolean }) {
  const accent = PUZZLE_ACCENTS[id];
  const iconSize = Math.round(size * 0.56);
  const uri = getEmblemUri(id, iconSize, accent.fg);
  return (
    <View
      style={[
        styles.badge,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.32),
          backgroundColor: accent.bg,
          borderColor: accent.border,
          opacity: muted ? 0.65 : 1,
        },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {uri ? <Image source={{ uri }} style={{ width: iconSize, height: iconSize }} resizeMode="contain" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
