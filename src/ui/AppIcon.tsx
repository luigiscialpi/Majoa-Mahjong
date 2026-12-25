import { Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { BlurStyle, FillType, ImageFormat, PaintStyle, Skia, StrokeCap, StrokeJoin } from '@shopify/react-native-skia';
import { colors } from './theme/colors';
import { fontFamilies } from './theme/typography';

export type AppIconName = 'help' | 'shuffle' | 'undo' | 'lock' | 'settings' | 'tab-map' | 'tab-games' | 'tab-album' | 'tab-settings';

type DrawnIconName = Exclude<AppIconName, 'help' | 'lock'>;
type TabIconName = 'tab-map' | 'tab-games' | 'tab-album' | 'tab-settings';

const TAB_ICON_PATHS = new Set<DrawnIconName>(['tab-map', 'tab-games', 'tab-album', 'tab-settings']);
const GLOW_PAD = 6;

/** Icone della barra di navigazione pre-generate con `node tools/generate-ui-icons.js` (zero Skia a runtime). */
const STATIC_TAB_ICONS: Readonly<Record<TabIconName, { active: ImageSourcePropType; inactive: ImageSourcePropType }>> = {
  'tab-map': {
    active: require('../../assets/icons/tab-map-active.png') as ImageSourcePropType,
    inactive: require('../../assets/icons/tab-map.png') as ImageSourcePropType,
  },
  'tab-games': {
    active: require('../../assets/icons/tab-games-active.png') as ImageSourcePropType,
    inactive: require('../../assets/icons/tab-games.png') as ImageSourcePropType,
  },
  'tab-album': {
    active: require('../../assets/icons/tab-album-active.png') as ImageSourcePropType,
    inactive: require('../../assets/icons/tab-album.png') as ImageSourcePropType,
  },
  'tab-settings': {
    active: require('../../assets/icons/tab-settings-active.png') as ImageSourcePropType,
    inactive: require('../../assets/icons/tab-settings.png') as ImageSourcePropType,
  },
};

const ICON_PATHS: Record<DrawnIconName, ReturnType<typeof Skia.Path.MakeFromSVGString>> = {
  undo: Skia.Path.MakeFromSVGString('M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H13'),
  shuffle: Skia.Path.MakeFromSVGString('M3 6h2.5a4 4 0 0 1 3.2 1.6l6.6 8.8a4 4 0 0 0 3.2 1.6H21m-4-4 4 4-4 4M3 18h2.5a4 4 0 0 0 3.2-1.6l6.6-8.8A4 4 0 0 1 18.5 6H21m-4-4 4 4-4 4'),
  settings: Skia.Path.MakeFromSVGString('M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z'),
  // Mappa piegata a 3 pannelli con segnaposto forato al centro (EvenOdd)
  'tab-map': Skia.Path.MakeFromSVGString('M1.8 5.2 L7.2 3.2 V18.6 L1.8 20.6 Z M8.3 3.2 L15.7 5.2 V20.6 L8.3 18.6 Z M16.8 5.2 L22.2 3.2 V18.6 L16.8 20.6 Z M12 7.4 C10.2 7.4 8.9 8.7 8.9 10.4 C8.9 12.7 12 16 12 16 C12 16 15.1 12.7 15.1 10.4 C15.1 8.7 13.8 7.4 12 7.4 Z M12 9.1 A1.35 1.35 0 1 0 12 11.8 A1.35 1.35 0 1 0 12 9.1 Z'),
  // Controller classico con croce direzionale e due pulsanti forati (EvenOdd)
  'tab-games': Skia.Path.MakeFromSVGString('M6.5 6.5 H17.5 C20.4 6.5 22.5 9.1 22.1 12.6 L21.6 16.5 C21.3 18.4 19.6 19.6 17.8 19.2 C16.9 19 16.2 18.3 15.7 17.4 L14.7 15.6 H9.3 L8.3 17.4 C7.8 18.3 7.1 19 6.2 19.2 C4.4 19.6 2.7 18.4 2.4 16.5 L1.9 12.6 C1.5 9.1 3.6 6.5 6.5 6.5 Z M6.6 9 H8.2 V10.5 H9.7 V12.1 H8.2 V13.6 H6.6 V12.1 H5.1 V10.5 H6.6 Z M15.2 10.9 A1.05 1.05 0 1 0 15.2 13 A1.05 1.05 0 1 0 15.2 10.9 Z M17.9 9.2 A1.05 1.05 0 1 0 17.9 11.3 A1.05 1.05 0 1 0 17.9 9.2 Z'),
  // Libro aperto a due pagine piene con taglio sul dorso
  'tab-album': Skia.Path.MakeFromSVGString('M2.5 5.6 C5.2 4.4 8.6 4.6 11.2 6 V19.6 C8.6 18.2 5.2 18 2.5 19.2 Z M21.5 5.6 C18.8 4.4 15.4 4.6 12.8 6 V19.6 C15.4 18.2 18.8 18 21.5 19.2 Z'),
  // Ingranaggio pieno a 8 denti con foro centrale (EvenOdd)
  'tab-settings': Skia.Path.MakeFromSVGString('M19.14 12.94 C19.18 12.64 19.2 12.33 19.2 12 C19.2 11.68 19.18 11.36 19.13 11.06 L21.16 9.48 C21.34 9.34 21.39 9.07 21.28 8.87 L19.36 5.55 C19.24 5.33 18.99 5.26 18.77 5.33 L16.38 6.29 C15.88 5.91 15.35 5.59 14.76 5.35 L14.4 2.81 C14.36 2.57 14.16 2.4 13.92 2.4 H10.08 C9.84 2.4 9.65 2.57 9.61 2.81 L9.25 5.35 C8.66 5.59 8.12 5.92 7.63 6.29 L5.24 5.33 C5.02 5.25 4.77 5.33 4.65 5.55 L2.74 8.87 C2.62 9.08 2.66 9.34 2.86 9.48 L4.89 11.06 C4.84 11.36 4.8 11.69 4.8 12 C4.8 12.31 4.82 12.64 4.87 12.94 L2.84 14.52 C2.66 14.66 2.61 14.93 2.72 15.13 L4.64 18.45 C4.76 18.67 5.01 18.74 5.23 18.67 L7.62 17.71 C8.12 18.09 8.65 18.41 9.24 18.65 L9.6 21.19 C9.65 21.43 9.84 21.6 10.08 21.6 H13.92 C14.16 21.6 14.36 21.43 14.39 21.19 L14.75 18.65 C15.34 18.41 15.88 18.09 16.37 17.71 L18.76 18.67 C18.98 18.75 19.23 18.67 19.35 18.45 L21.27 15.13 C21.39 14.91 21.34 14.66 21.15 14.52 L19.14 12.94 Z M12 8.5 A3.5 3.5 0 1 0 12 15.5 A3.5 3.5 0 1 0 12 8.5 Z'),
};

const iconCache = new Map<string, string>();

/**
 * Genera l'immagine PNG dell'icona una volta sola fuori schermo e la restituisce come data URI.
 * Evita di montare un <Canvas> Skia (TextureView hardware Vulkan) permanente nella barra dei comandi
 * per ogni singola icona statica da 24 dp (docs/rendering.md).
 */
function getIconUri(name: DrawnIconName, size: number, color: string, glow: boolean): string | null {
  const key = `${name}:${size}:${color}:${glow ? 1 : 0}`;
  const hit = iconCache.get(key);
  if (hit) return hit;
  try {
    const path = ICON_PATHS[name];
    if (!path) return null;
    const filled = TAB_ICON_PATHS.has(name);
    if (filled) path.setFillType(FillType.EvenOdd);
    const scale = 2; // retina 2x per nitidezza perfetta
    const pad = glow ? GLOW_PAD : 0;
    const pxTotal = Math.round((size + pad * 2) * scale);
    const pxIcon = Math.round(size * scale);
    const surface = Skia.Surface.MakeOffscreen(pxTotal, pxTotal);
    if (!surface) return null;
    const canvas = surface.getCanvas();
    canvas.translate(pad * scale, pad * scale);
    canvas.scale(pxIcon / 24, pxIcon / 24);
    if (glow) {
      const glowPaint = Skia.Paint();
      glowPaint.setAntiAlias(true);
      glowPaint.setStyle(filled ? PaintStyle.Fill : PaintStyle.Stroke);
      glowPaint.setColor(Skia.Color(color));
      glowPaint.setAlphaf(0.45);
      glowPaint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 2.2, true));
      canvas.drawPath(path, glowPaint);
    }
    const paint = Skia.Paint();
    paint.setAntiAlias(true);
    paint.setStyle(filled ? PaintStyle.Fill : PaintStyle.Stroke);
    if (!filled) {
      paint.setStrokeWidth(1.9);
      paint.setStrokeCap(StrokeCap.Round);
      paint.setStrokeJoin(StrokeJoin.Round);
    }
    paint.setColor(Skia.Color(color));
    canvas.drawPath(path, paint);
    surface.flush();
    const img = surface.makeImageSnapshot();
    const uri = `data:image/png;base64,${img.encodeToBase64(ImageFormat.PNG, 100)}`;
    iconCache.set(key, uri);
    return uri;
  } catch {
    return null;
  }
}

/** Piccolo set di icone monocromatiche (a contorno o piene per la barra di navigazione). */
export function AppIcon({ name, size = 24, color = colors.ink, glow = false }: { name: AppIconName; size?: number; color?: string; glow?: boolean }) {
  if (name === 'help') {
    return (
      <View style={[styles.box, { width: size, height: size }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[styles.helpCircle, { width: size * 0.82, height: size * 0.82, borderRadius: size, borderColor: color }]}>
          <Text allowFontScaling={false} style={{ color, fontFamily: fontFamilies.bodyBold, fontSize: size * 0.57, lineHeight: size * 0.67 }}>?</Text>
        </View>
      </View>
    );
  }

  if (name === 'lock') {
    return (
      <View style={[styles.lockBox, { width: size, height: size }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[styles.lockShackle, { width: size * 0.52, height: size * 0.44, borderColor: color }]} />
        <View style={[styles.lockBody, { width: size * 0.78, height: size * 0.52, borderColor: color }]} />
      </View>
    );
  }

  if (name === 'tab-map' || name === 'tab-games' || name === 'tab-album' || name === 'tab-settings') {
    const isDefaultActive = glow && color.toLowerCase() === '#f6cf63';
    const isDefaultInactive = !glow && color.toLowerCase() === '#8da8a0';
    if (isDefaultActive || isDefaultInactive) {
      const drawSize = isDefaultActive ? size + GLOW_PAD * 2 : size;
      const source = isDefaultActive ? STATIC_TAB_ICONS[name].active : STATIC_TAB_ICONS[name].inactive;
      return (
        <View style={[styles.box, { width: size, height: size }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Image source={source} style={{ width: drawSize, height: drawSize, margin: isDefaultActive ? -GLOW_PAD : 0 }} resizeMode="contain" />
        </View>
      );
    }
  }

  const uri = getIconUri(name, size, color, glow);
  const drawSize = glow ? size + GLOW_PAD * 2 : size;
  return (
    <View style={[styles.box, { width: size, height: size }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {uri ? (
        <Image source={{ uri }} style={{ width: drawSize, height: drawSize, margin: glow ? -GLOW_PAD : 0 }} resizeMode="contain" />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', position: 'relative' },
  helpCircle: { borderWidth: 1.6, alignItems: 'center', justifyContent: 'center' },
  lockBox: { alignItems: 'center', justifyContent: 'center' },
  lockShackle: { borderWidth: 1.5, borderBottomWidth: 0, borderTopLeftRadius: 6, borderTopRightRadius: 6, marginBottom: -1 },
  lockBody: { borderWidth: 1.5, borderRadius: 2 },
});
