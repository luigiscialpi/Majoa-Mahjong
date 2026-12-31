import { Canvas, DashPathEffect, Group, ImageSVG, RoundedRect, rect as clipRect, type SkSVG } from '@shopify/react-native-skia';
import { StyleSheet, View } from 'react-native';
import { Text } from './AppText';
import type { MissingQuestion } from '../domain/missingPiece';
import { drawingLayout, optionLayout } from './missingGeometry';
import { fontFamilies } from './theme/typography';

const HOLE_FILL = '#6d5cc9';
const HOLE_INK = '#ffe9a8';

export type MissingDrawingProps = {
  svg: SkSVG | null;
  /** Larghezza del disegno, in dp (l'altezza è 4/3). */
  width: number;
  question: Pick<MissingQuestion, 'x' | 'y' | 'size'>;
};

/** L'animale intero con il quadrato tolto: viola, bordo tratteggiato e un «?» in mezzo, come nell'originale. */
export function MissingDrawing({ svg, width, question }: MissingDrawingProps) {
  const { height, hole, radius, strokeWidth, dash, fontSize } = drawingLayout(question, width);
  return (
    <View style={{ width, height }}>
      <Canvas style={{ width, height }}>
        <ImageSVG svg={svg} width={width} height={height} />
        <RoundedRect x={hole.x} y={hole.y} width={hole.size} height={hole.size} r={radius} color={HOLE_FILL} />
        <RoundedRect x={hole.x} y={hole.y} width={hole.size} height={hole.size} r={radius} color={HOLE_INK} style="stroke" strokeWidth={strokeWidth}>
          <DashPathEffect intervals={[dash[0], dash[1]]} />
        </RoundedRect>
      </Canvas>
      {/* Il «?» è un testo di React Native sopra il canvas: niente font da caricare in Skia */}
      <View style={[styles.mark, { left: hole.x, top: hole.y, width: hole.size, height: hole.size }]} pointerEvents="none">
        <Text fixed style={[styles.markText, { fontSize, lineHeight: fontSize * 1.2 }]}>?</Text>
      </View>
    </View>
  );
}

export type MissingOptionProps = {
  svg: SkSVG | null;
  /** Lato della risposta, in dp. */
  size: number;
  question: Pick<MissingQuestion, 'x' | 'y' | 'size'>;
};

/** Una risposta: la parte di `svg` che sta dentro il quadrato tolto della domanda, ingrandita fino a riempire `size`. */
export function MissingOption({ svg, size, question }: MissingOptionProps) {
  const { origin, svg: box } = optionLayout(question, size);
  return (
    <Canvas style={{ width: size, height: size }}>
      <Group clip={clipRect(0, 0, size, size)}>
        {/* `ImageSVG` non applica x e y quando uno dei due è zero: si trasla con un Group, come in `SlidingBoard` */}
        <Group transform={[{ translateX: origin.x }, { translateY: origin.y }]}>
          <ImageSVG svg={svg} width={box.width} height={box.height} />
        </Group>
      </Group>
    </Canvas>
  );
}

const styles = StyleSheet.create({
  mark: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  markText: { fontFamily: fontFamilies.title, color: HOLE_INK, textAlign: 'center', includeFontPadding: false },
});
