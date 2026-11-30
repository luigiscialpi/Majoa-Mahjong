import { Canvas, Group, ImageSVG, RoundedRect, rect as clipRect, type SkSVG } from '@shopify/react-native-skia';
import { pieceLayout } from './slidingGeometry';
import { colors } from './theme/colors';

const BACKGROUND = '#fbf6e6';

export type SlidingBoardProps = {
  svg: SkSVG | null;
  /** Lato della tavola, in dp. */
  size: number;
  columns: number;
  rows: number;
  /** Il pezzo in ogni casella; il pezzo `columns × rows − 1` è la casella vuota. */
  board: readonly number[];
  /** Disegna anche l'ultimo pezzo (il modello da ricomporre). */
  drawBlank?: boolean;
  /** Spazio tra i pezzi, in dp (0 per il modello). */
  gap?: number;
};

/**
 * La tavola del puzzle scorrevole in un solo canvas: ogni pezzo è la sua porzione dell'animale, ritagliata e messa nella casella
 * in cui si trova. Il pezzo `p` mostra la colonna `p % columns` e la riga `⌊p / columns⌋` del quadrato dell'animale.
 */
export function SlidingBoard({ svg, size, columns, rows, board, drawBlank = false, gap = 2 }: SlidingBoardProps) {
  const blank = columns * rows - 1;
  return (
    <Canvas style={{ width: size, height: size }}>
      <RoundedRect x={0} y={0} width={size} height={size} r={gap === 0 ? 0 : 8} color={gap === 0 ? BACKGROUND : colors.panel} />
      {board.map((piece, cell) => {
        if (piece === blank && !drawBlank) return null;
        const { clip, origin, svg: box } = pieceLayout(piece, cell, columns, rows, size, gap);
        return (
          <Group key={cell} clip={clipRect(clip.x, clip.y, clip.width, clip.height)}>
            {/* `ImageSVG` non applica x e y quando uno dei due è zero: si trasla con un Group, come in `tile.tsx` */}
            <Group transform={[{ translateX: origin.x }, { translateY: origin.y }]}>
              <ImageSVG svg={svg} width={box.width} height={box.height} />
            </Group>
          </Group>
        );
      })}
    </Canvas>
  );
}
