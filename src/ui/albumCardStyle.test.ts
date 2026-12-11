import { ALBUM_CARD_RADIUS, ALBUM_CARD_SHADOW, ALBUM_PAD_BOTTOM, ALBUM_PAD_SIDE, ALBUM_PAD_TOP, LOCKED_FROM, LOCKED_TO, POPUP_MARGIN_BOTTOM, POPUP_PAD, UNKNOWN_COLOR, albumArtBox } from './albumCardStyle';

// Le misure del cartone delle carte d'album, lette dal CSS dell'originale
const fs: { readFileSync(file: string, encoding: string): string } = jest.requireActual('fs');
const html = fs.readFileSync('reference/majoa-originale/Majoa Mahjong.html', 'utf8');
const rule = (selector: string) => new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\{[^}]*\\}`).exec(html)![0];

describe('il cartone delle carte d\'album, come nell\'originale', () => {
  test('`.albcard`: raggio, margine 6 6 8, ombra di 4 e colore del testo', () => {
    const css = rule('.albcard');
    expect(ALBUM_CARD_RADIUS).toBe(Number(/border-radius:(\d+)px/.exec(css)![1]));
    expect(/padding:(\d+)px (\d+)px (\d+)px/.exec(css)!.slice(1).map(Number)).toEqual([ALBUM_PAD_TOP, ALBUM_PAD_SIDE, ALBUM_PAD_BOTTOM]);
    expect(ALBUM_CARD_SHADOW).toBe(Number(/box-shadow:0 (\d+)px 0/.exec(css)![1]));
    expect(UNKNOWN_COLOR).toBe(/color:(#[0-9a-f]{6})/.exec(css)![1]);
    expect(/linear-gradient\(145deg,(#[0-9a-f]{6}),(#[0-9a-f]{6})\)/.exec(css)!.slice(1)).toEqual(['#fffdf3', '#eadcb4']);
  });

  test('`.albcard.lock`: gradiente grigio-azzurro', () => {
    expect(/linear-gradient\(145deg,(#[0-9a-f]{6}),(#[0-9a-f]{6})\)/.exec(rule('.albcard.lock'))!.slice(1)).toEqual([LOCKED_FROM, LOCKED_TO]);
  });

  test('`.albpop`: raggio e margine di 4; 6 sotto per l\'ombra', () => {
    const css = rule('.albpop');
    expect(ALBUM_CARD_RADIUS).toBe(Number(/border-radius:(\d+)px/.exec(css)![1]));
    expect(POPUP_PAD).toBe(Number(/padding:(\d+)px/.exec(css)![1]));
    expect(POPUP_MARGIN_BOTTOM).toBe(Number(/margin-bottom:(\d+)px/.exec(rule('#giftIcon:has(.albpop)'))![1]));
  });

  test('valori attesi', () => {
    expect([ALBUM_CARD_RADIUS, ALBUM_CARD_SHADOW, ALBUM_PAD_TOP, ALBUM_PAD_SIDE, ALBUM_PAD_BOTTOM, POPUP_PAD, POPUP_MARGIN_BOTTOM]).toEqual([14, 4, 6, 6, 8, 4, 6]);
  });
});

describe('albumArtBox', () => {
  test('il disegno sta nella carta tolto il margine: 6 per lato, 6 sopra e 8 sotto', () => {
    expect(albumArtBox(173, 222)).toEqual({ width: 161, height: 208 });
    expect(albumArtBox(100, 129)).toEqual({ width: 88, height: 115 });
  });
});
