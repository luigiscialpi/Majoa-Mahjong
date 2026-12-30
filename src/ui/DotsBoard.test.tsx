import { render, screen } from '@testing-library/react-native';
import type { ReactTestRendererJSON } from 'react-test-renderer';
import { DotsBoard } from './DotsBoard';
import { LINE, REVEAL } from './dotsGeometry';

// Skia non si carica nei test: ogni componente diventa un elemento con il suo nome e le sue proprietà
jest.mock('@shopify/react-native-skia', () => {
  const React = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports
  const host = (name: string) => ({ children, ...props }: { children?: unknown }) => React.createElement(name, props, children);
  return { Canvas: host('Canvas'), Group: host('Group'), ImageSVG: host('ImageSVG'), Path: host('Path') };
});

type Json = ReactTestRendererJSON;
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

const points = [[30, 30], [290, 30], [290, 290], [30, 290]] as const;
const svg = { id: 'animale' } as never;
const board = (joined: number, won = false) => render(<DotsBoard size={360} points={points} joined={joined} won={won} svg={svg} />);

test('il canvas è quadrato e scala il riquadro di 320', async () => {
  await board(0);
  expect(ofType('Canvas')[0].props.style).toEqual({ width: 360, height: 360 });
  expect(ofType('Group')[0].props.transform).toEqual([{ scale: 360 / 320 }]);
});

test.each([0, 1])('con %i punti uniti non c\'è nessuna linea', async (joined) => {
  await board(joined);
  expect(ofType('Path')).toHaveLength(0);
});

test('con 3 punti uniti una linea aperta di 5 rosa con capi tondi; niente disegno', async () => {
  await board(3);
  expect(ofType('Path')).toHaveLength(1);
  expect(ofType('Path')[0].props).toMatchObject({ path: 'M30.0 30.0 L290.0 30.0 L290.0 290.0', color: LINE.color, style: 'stroke', strokeWidth: LINE.width, strokeCap: 'round', strokeJoin: 'round' });
  expect(ofType('ImageSVG')).toHaveLength(0);
});

test('a partita vinta: contorno chiuso riempito, bordo sopra e il disegno ingrandito', async () => {
  await board(4, true);
  const [fill, line] = ofType('Path').map((p) => p.props);
  expect(fill).toMatchObject({ color: REVEAL.fill, path: 'M30.0 30.0 L290.0 30.0 L290.0 290.0 L30.0 290.0 Z' });
  expect(fill.style).toBeUndefined();
  expect(line).toMatchObject({ style: 'stroke', path: fill.path });
  expect(ofType('ImageSVG')[0].props).toMatchObject({ svg, width: 60, height: 80 });
  expect(ofType('Group')[1].props.transform).toEqual([{ translateX: REVEAL.x }, { translateY: REVEAL.y }, { scale: REVEAL.scale }]);
});

test('senza il disegno caricato restano contorno e linee', async () => {
  await render(<DotsBoard size={360} points={points} joined={4} won svg={null} />);
  expect(ofType('Path')).toHaveLength(2);
  expect(ofType('ImageSVG')).toHaveLength(0);
});
