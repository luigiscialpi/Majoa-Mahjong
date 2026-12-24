import { Canvas, Group, ImageSVG, LinearGradient, RoundedRect, rect as clipRect, rrect, vec, type SkSVG } from '@shopify/react-native-skia';
import { CARDBOARD, gradientPoints } from './cardboardStyle';
import { BLANK_COLOR, CARD_RADIUS, CARD_SHADOW, MODEL_RADIUS, SLIDING_GAP, canvasSize, pieceLayout, slidingCards } from './slidingGeometry';

export type SlidingBoardProps = {
  svg: SkSVG | null;
  /** Lato della tavola (o del disegno del modello), in dp. */
  size: number;
  columns: number;
  rows: number;
  /** Il pezzo in ogni casella; il pezzo `columns × rows − 1` è la casella vuota. */
  board: readonly number[];
  /** Disegna anche l'ultimo pezzo (il modello da ricomporre). */
  drawBlank?: boolean;
  /** Spazio tra i pezzi, in dp (4 come nell'originale; 0 per il modello, che è un solo riquadro). */
  gap?: number;
};

type CardProps = { x: number; y: number; width: number; height: number; radius: number };

/** Un riquadro di cartone nel canvas: l'ombra piena sotto e il gradiente a 145° sopra (`Cardboard` per le viste, qui dentro Skia). */
function Card({ x, y, width, height, radius }: CardProps) {
  const { start, end } = gradientPoints(width, height, CARDBOARD.angle);
  return (
    <>
      <RoundedRect x={x} y={y + CARD_SHADOW} width={width} height={height} r={radius} color={CARDBOARD.shadow} />
      <RoundedRect x={x} y={y} width={width} height={height} r={radius}>
        <LinearGradient start={vec(x + start.x, y + start.y)} end={vec(x + end.x, y + end.y)} colors={[CARDBOARD.from, CARDBOARD.to]} />
      </RoundedRect>
    </>
  );
}

/**
 * La tavola del puzzle scorrevole in un solo canvas: ogni casella è una cartolina di cartone (la vuota è scura) e ogni pezzo è la
 * sua porzione dell'animale, ritagliata negli angoli della cartolina. Il modello (`gap` 0) è un solo riquadro con il disegno intero.
 * Il pezzo `p` mostra la colonna `p % columns` e la riga `⌊p / columns⌋` del quadrato dell'animale.
 */
export function SlidingBoard({ svg, size, columns, rows, board, drawBlank = false, gap = SLIDING_GAP }: SlidingBoardProps) {
  const blank = columns * rows - 1;
  const model = gap === 0;
  const { width, height, pad } = canvasSize(size, model);
  const cards = model ? [] : slidingCards(board, columns, rows, size, gap, drawBlank);
  return (
    <Canvas style={{ width, height }}>
      {model ? (
        <Card x={0} y={0} width={width} height={width} radius={MODEL_RADIUS} />
      ) : (
        cards.map((card) =>
          card.blank ? (
            <RoundedRect key={card.cell} x={card.x} y={card.y} width={card.width} height={card.height} r={CARD_RADIUS} color={BLANK_COLOR} />
          ) : (
            <Card key={card.cell} x={card.x} y={card.y} width={card.width} height={card.height} radius={CARD_RADIUS} />
          ),
        )
      )}
      <Group transform={[{ translateX: pad }, { translateY: pad }]}>
        {board.map((piece, cell) => {
          if (piece === blank && !drawBlank) return null;
          const { clip, origin, svg: box } = pieceLayout(piece, cell, columns, rows, size, gap);
          const area = clipRect(clip.x, clip.y, clip.width, clip.height);
          return (
            <Group key={cell} clip={model ? area : rrect(area, CARD_RADIUS, CARD_RADIUS)}>
              {/* `ImageSVG` non applica x e y quando uno dei due è zero: si trasla con un Group, come in `tile.tsx` */}
              <Group transform={[{ translateX: origin.x }, { translateY: origin.y }]}>
                <ImageSVG svg={svg} width={box.width} height={box.height} />
              </Group>
            </Group>
          );
        })}
      </Group>
    </Canvas>
  );
}
