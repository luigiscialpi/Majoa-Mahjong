import { Canvas, Group, ImageSVG, Path, type SkSVG } from '@shopify/react-native-skia';
import { DOTS_VIEW, type DotPoint } from '../domain/dotsPuzzle';
import { LINE, REVEAL, dotsPath } from './dotsGeometry';

export type DotsBoardProps = {
  /** Lato del canvas in dp. */
  size: number;
  points: readonly DotPoint[];
  /** Quanti punti sono uniti. */
  joined: number;
  /** A partita vinta: il contorno si chiude, si riempie e compare il disegno. */
  won: boolean;
  svg: SkSVG | null;
};

/** Le linee tra i puntini e, alla fine, la figura riempita con il disegno; i puntini sono viste sopra il canvas. */
export function DotsBoard({ size, points, joined, won, svg }: DotsBoardProps) {
  const outline = dotsPath(points, won ? points.length : joined, won);
  return (
    <Canvas style={{ width: size, height: size }}>
      <Group transform={[{ scale: size / DOTS_VIEW }]}>
        {won ? <Path path={outline} color={REVEAL.fill} /> : null}
        {joined > 1 ? <Path path={outline} color={LINE.color} style="stroke" strokeWidth={LINE.width} strokeCap="round" strokeJoin="round" /> : null}
        {won && svg ? (
          <Group transform={[{ translateX: REVEAL.x }, { translateY: REVEAL.y }, { scale: REVEAL.scale }]}>
            <ImageSVG svg={svg} width={60} height={80} />
          </Group>
        ) : null}
      </Group>
    </Canvas>
  );
}
