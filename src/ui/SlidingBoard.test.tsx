import { render, screen } from '@testing-library/react-native';
import type { ReactTestRendererJSON } from 'react-test-renderer';
import { CARDBOARD, gradientPoints } from './cardboardStyle';
import { SlidingBoard } from './SlidingBoard';
import { BLANK_COLOR, CARD_RADIUS, CARD_SHADOW, MODEL_RADIUS, pieceLayout } from './slidingGeometry';

// Skia non si carica nei test: ogni componente diventa un elemento con il suo nome e le sue proprietà, così si vede cosa si disegna
jest.mock('@shopify/react-native-skia', () => {
  const React = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports
  const host = (name: string) => ({ children, ...props }: { children?: unknown }) => React.createElement(name, props, children);
  return {
    Canvas: host('Canvas'),
    Group: host('Group'),
    ImageSVG: host('ImageSVG'),
    RoundedRect: host('RoundedRect'),
    LinearGradient: host('LinearGradient'),
    vec: (x: number, y: number) => ({ x, y }),
    rect: (x: number, y: number, width: number, height: number) => ({ x, y, width, height }),
    rrect: (area: unknown, rx: number, ry: number) => ({ area, rx, ry }),
  };
});

type Json = ReactTestRendererJSON;
const svg = { id: 'animale' } as never;
const ofType = (type: string): Json[] => {
  const found: Json[] = [];
  const walk = (node: Json | string) => {
    if (typeof node === 'string') return;
    if (node.type === type) found.push(node);
    (node.children ?? []).forEach(walk);
  };
  walk(screen.toJSON() as Json);
  return found;
};
const rects = () => ofType('RoundedRect');
const canvas = () => ofType('Canvas')[0];

// La tavola 3×3 con la casella vuota (il pezzo 8) in mezzo
const board = [1, 2, 3, 4, 8, 5, 6, 7, 0];

describe('la tavola', () => {
  async function renderBoard(extra: Partial<Parameters<typeof SlidingBoard>[0]> = {}) {
    await render(<SlidingBoard svg={svg} size={360} columns={3} rows={3} board={board} {...extra} />);
  }

  test('il canvas ha sotto lo spazio per l\'ombra e il fondo non è più un vassoio unico', async () => {
    await renderBoard();
    expect(canvas().props.style).toEqual({ width: 360, height: 363 });
    expect(rects().some((r) => r.props.width === 360)).toBe(false);
  });

  test('otto cartoline con ombra e gradiente e una casella vuota scura: 17 riquadri', async () => {
    await renderBoard();
    expect(rects()).toHaveLength(17);
    expect(ofType('LinearGradient')).toHaveLength(8);
  });

  test('ogni cartolina è larga una casella meno l\'intervallo di 4 e ha il raggio di `.slc`', async () => {
    await renderBoard();
    const gradients = rects().filter((r) => (r.children ?? []).length > 0);
    expect(gradients).toHaveLength(8);
    for (const card of gradients) expect(card.props).toMatchObject({ width: 116, height: 116, r: CARD_RADIUS });
    expect(gradients.map((c) => [c.props.x, c.props.y])).toEqual(
      [0, 1, 2, 3, 5, 6, 7, 8].map((cell) => [(cell % 3) * 120 + 2, Math.floor(cell / 3) * 120 + 2]),
    );
  });

  test('l\'ombra è un riquadro scuro uguale, spostato in basso di 3, sotto la cartolina', async () => {
    await renderBoard();
    const all = rects();
    const shadows = all.filter((r) => r.props.color === CARDBOARD.shadow);
    expect(shadows).toHaveLength(8);
    for (const shadow of shadows) {
      const card = all[all.indexOf(shadow) + 1];
      expect(card.props).toMatchObject({ x: shadow.props.x, width: shadow.props.width, height: shadow.props.height, r: shadow.props.r });
      expect(shadow.props.y).toBe((card.props.y as number) + CARD_SHADOW);
    }
  });

  test('il gradiente è quello del cartone, a 145°, dentro la sua cartolina', async () => {
    await renderBoard();
    const first = ofType('LinearGradient')[0].props as { colors: string[]; start: { x: number; y: number }; end: { x: number; y: number } };
    expect(first.colors).toEqual([CARDBOARD.from, CARDBOARD.to]);
    const { start, end } = gradientPoints(116, 116, 145);
    expect([first.start.x, first.start.y, first.end.x, first.end.y]).toEqual([2 + start.x, 2 + start.y, 2 + end.x, 2 + end.y]);
  });

  test('la casella vuota è un riquadro scuro, senza gradiente né ombra, dove sta il vuoto', async () => {
    await renderBoard();
    const dark = rects().filter((r) => r.props.color === BLANK_COLOR);
    expect(dark).toHaveLength(1);
    expect(dark[0].props).toMatchObject({ x: 122, y: 122, width: 116, height: 116, r: CARD_RADIUS });
    expect(dark[0].children ?? []).toHaveLength(0);
  });

  test('il vuoto che si sposta porta con sé la casella scura', async () => {
    await renderBoard({ board: [8, 1, 2, 3, 4, 5, 6, 7, 0] });
    expect(rects().filter((r) => r.props.color === BLANK_COLOR)[0].props).toMatchObject({ x: 2, y: 2 });
  });

  test('i pezzi sono ritagliati negli angoli arrotondati della cartolina e il vuoto non si disegna', async () => {
    await renderBoard();
    const images = ofType('ImageSVG');
    expect(images).toHaveLength(8);
    const clips = ofType('Group').filter((g) => g.props.clip && 'rx' in (g.props.clip as object));
    expect(clips).toHaveLength(8);
    for (const group of clips) expect(group.props.clip).toMatchObject({ rx: CARD_RADIUS, ry: CARD_RADIUS });
    const first = pieceLayout(1, 0, 3, 3, 360, 4);
    expect(clips[0].props.clip).toMatchObject({ area: first.clip });
    expect(images[0].props).toMatchObject({ svg, width: first.svg.width, height: first.svg.height });
  });

  test('senza margine: i pezzi stanno al loro posto', async () => {
    await renderBoard();
    const translate = ofType('Group').find((g) => Array.isArray(g.props.transform) && (g.props.transform as { translateX?: number }[])[0].translateX === 0 && (g.props.transform as { translateY?: number }[])[1].translateY === 0);
    expect(translate).toBeTruthy();
  });

  test('con un intervallo diverso le cartoline cambiano misura', async () => {
    await renderBoard({ gap: 8 });
    expect(rects().filter((r) => (r.children ?? []).length > 0)[0].props).toMatchObject({ width: 112, x: 4 });
  });
});

describe('il modello', () => {
  async function renderModel() {
    await render(<SlidingBoard svg={svg} size={80} columns={3} rows={3} board={[0, 1, 2, 3, 4, 5, 6, 7, 8]} drawBlank gap={0} />);
  }

  test('un solo riquadro di cartone di 84, con il raggio di `.slprev svg` e l\'ombra sotto, in un canvas di 84 × 87', async () => {
    await renderModel();
    expect(canvas().props.style).toEqual({ width: 84, height: 87 });
    expect(rects()).toHaveLength(2);
    const [shadow, card] = rects();
    expect(shadow.props).toMatchObject({ x: 0, y: CARD_SHADOW, width: 84, height: 84, r: MODEL_RADIUS, color: CARDBOARD.shadow });
    expect(card.props).toMatchObject({ x: 0, y: 0, width: 84, height: 84, r: MODEL_RADIUS });
    expect(ofType('LinearGradient')).toHaveLength(1);
  });

  test('il disegno intero sta dentro il margine di 2, con tutti e nove i pezzi e angoli dritti', async () => {
    await renderModel();
    expect(ofType('ImageSVG')).toHaveLength(9);
    const inner = ofType('Group').find((g) => Array.isArray(g.props.transform) && (g.props.transform as { translateX?: number }[])[0].translateX === 2);
    expect(inner).toBeTruthy();
    expect((inner!.props.transform as { translateY?: number }[])[1].translateY).toBe(2);
    expect(ofType('Group').some((g) => g.props.clip && 'rx' in (g.props.clip as object))).toBe(false);
  });
});
