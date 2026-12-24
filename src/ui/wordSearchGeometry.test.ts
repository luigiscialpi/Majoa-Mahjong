import { CELL, GRID, WORD_LIST, wordSearchBoardSize, wordSearchCellOrigin, wordSearchCellSize } from './wordSearchGeometry';
import { sizeFor } from './puzzleLayout';

const fs: { readFileSync(path: string, encoding: string): string } = jest.requireActual('fs');
const html = fs.readFileSync('reference/majoa-originale/Majoa Mahjong.html', 'utf8');

describe('wordSearchGeometry', () => {
  test('colori e misure coincidono con il CSS dell’originale', () => {
    expect(html).toContain('.wgrid{display:grid;gap:3px;background:#fff7dd;padding:6px;border-radius:12px;box-shadow:0 5px 0 rgba(0,0,0,.35)}');
    expect(GRID).toEqual({ gap: 3, pad: 6, radius: 12, shadow: 5, color: '#fff7dd' });

    expect(html).toContain('.wcell{padding:0;min-height:0;border-radius:6px;background:#fffdf3;color:#222;font-size:18px;font-weight:800;box-shadow:none}');
    expect(html).toContain('.wcell.on{background:#ffd9a0}.wcell.fnd{background:#9be37a}');
    expect(CELL).toEqual({
      radius: 6,
      color: '#fffdf3',
      selected: '#ffd9a0',
      found: '#9be37a',
      text: '#222222',
      fontSize: 18,
    });

    expect(html).toContain('.wlist{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;font-weight:800;color:#fff;max-width:380px}');
    expect(WORD_LIST).toEqual({ gap: 8, maxWidth: 380, color: '#ffffff' });
  });

  test('wordSearchCellSize segue la formula di buildWords', () => {
    expect(html).toContain('Math.min(sizeFor(n,n+1.5,280),Math.floor(340/n))');
    for (const n of [6, 7, 8]) {
      expect(wordSearchCellSize(n, 412, 915)).toBe(Math.min(sizeFor(n, n + 1.5, 280, 412, 915), Math.floor(340 / n)));
    }
  });

  test('boardSize e cellOrigin posizionano correttamente le caselle', () => {
    const n = 6;
    const cell = 50;
    expect(wordSearchBoardSize(n, cell)).toBe(6 * 50 + 5 * 3 + 12);
    expect(wordSearchCellOrigin(0, n, cell)).toEqual({ left: 6, top: 6 });
    expect(wordSearchCellOrigin(1, n, cell)).toEqual({ left: 59, top: 6 });
    expect(wordSearchCellOrigin(6, n, cell)).toEqual({ left: 6, top: 59 });
  });
});
