import { HOLE_DASH, HOLE_RADIUS, HOLE_STROKE, MARK_FONT_SIZE, drawingLayout, optionLayout } from './missingGeometry';

const square = { x: 10, y: 20, size: 28 };

describe('drawingLayout', () => {
  test('a 120 dp di larghezza ogni misura si raddoppia (120 / 60) e l\'altezza è 160', () => {
    expect(drawingLayout(square, 120)).toEqual({
      height: 160,
      hole: { x: 20, y: 40, size: 56 },
      radius: 6,
      strokeWidth: 2.8,
      dash: [6, 4],
      fontSize: 32,
    });
  });

  test('le misure del buco sono quelle dell\'originale: angoli 3, bordo 1,4 tratteggiato 3 + 2, «?» di 16', () => {
    expect([HOLE_RADIUS, HOLE_STROKE, HOLE_DASH, MARK_FONT_SIZE]).toEqual([3, 1.4, [3, 2], 16]);
    const unit = drawingLayout(square, 60);
    expect([unit.radius, unit.strokeWidth, unit.dash, unit.fontSize]).toEqual([3, 1.4, [3, 2], 16]);
  });

  test('il buco resta nello stesso punto del disegno a qualunque larghezza', () => {
    const small = drawingLayout(square, 60);
    const big = drawingLayout(square, 240);
    expect(big.hole.x / small.hole.x).toBe(4);
    expect(big.hole.size / small.hole.size).toBe(4);
    expect(big.height / small.height).toBe(4);
  });
});

describe('optionLayout', () => {
  test('a 56 dp il quadrato tolto (28 unità) vale il doppio: SVG 120×160, spostato di -20 e -40', () => {
    expect(optionLayout(square, 56)).toEqual({ origin: { x: -20, y: -40 }, svg: { width: 120, height: 160 } });
  });

  test.each([
    [{ x: 7, y: 19, size: 28 }, 156],
    [{ x: 25.4, y: 37.2, size: 24 }, 100],
    [{ x: 9.5, y: 21, size: 26 }, 100],
  ])('il quadrato %j, in %i dp: l\'angolo cade in (0, 0) e quello opposto in (lato, lato)', (sq, side) => {
    const { origin, svg } = optionLayout(sq, side);
    const k = svg.width / 60;
    expect(origin.x + sq.x * k).toBeCloseTo(0, 9);
    expect(origin.y + sq.y * k).toBeCloseTo(0, 9);
    expect(origin.x + (sq.x + sq.size) * k).toBeCloseTo(side, 9);
    expect(origin.y + (sq.y + sq.size) * k).toBeCloseTo(side, 9);
    expect(svg.height).toBeCloseTo((svg.width * 80) / 60, 9);
  });
});
