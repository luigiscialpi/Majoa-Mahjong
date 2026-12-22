import { HINT_RING } from './puzzleLayout';
import { BALL, BALL_WIDTH, HINT_OUTSET, HINT_RING_OUTSET, JAR, JARS_ROW, JAR_COLORS, UNDO_BUTTON } from './jarsGeometry';

// Misure e colori letti dal sorgente dell'originale: il CSS di `.jars`, `.jar` e `.pbtn`
const fs: { readFileSync(file: string, encoding: string): string } = jest.requireActual('fs');
const html = fs.readFileSync('reference/majoa-originale/Majoa Mahjong.html', 'utf8');
const rule = (selector: string) => new RegExp(`${selector.replace(/[.#]/g, '\\$&')}\\{([^}]*)\\}`).exec(html)![1];
const num = (text: string, pattern: RegExp) => Number(pattern.exec(text)![1]);
const buildJars = html.slice(html.indexOf('function buildJars'), html.indexOf('// ---- Collega le coppie ----'));
/** `rgba(255,255,255,.18)` come lo scrive il CSS e come lo scriviamo noi: stessi numeri. */
const rgba = (text: string) => /rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/.exec(text)!.slice(1).map(Number);

describe('le misure, come nell\'originale', () => {
  test('`.jars`: a capo, intervallo di 10 e larghezza al più 380', () => {
    const css = rule('.jars');
    expect(JARS_ROW.gap).toBe(num(css, /gap:(\d+)px/));
    expect(JARS_ROW.maxWidth).toBe(num(css, /max-width:(\d+)px/));
    expect(css).toContain('flex-wrap:wrap');
    expect(css).toContain('justify-content:center');
  });

  test('`.jar`: 66 × 216, margine 5, bordo 3, intervallo 2 e dal basso verso l\'alto', () => {
    const css = rule('.jar');
    expect([JAR.width, JAR.height]).toEqual([num(css, /width:(\d+)px/), num(css, /height:(\d+)px/)]);
    expect(JAR.pad).toBe(num(css, /padding:(\d+)px/));
    expect(JAR.gap).toBe(num(css, /gap:(\d+)px/));
    expect(JAR.border).toBe(num(css, /border:(\d+)px solid/));
    expect(css).toContain('flex-direction:column-reverse');
  });

  test('`.jar`: angoli 12 sopra e 24 sotto', () => {
    expect(/border-radius:(\d+)px (\d+)px (\d+)px (\d+)px/.exec(rule('.jar'))!.slice(1).map(Number)).toEqual([JAR.topRadius, JAR.topRadius, JAR.bottomRadius, JAR.bottomRadius]);
  });

  test('`.jar`: fondo bianco al 18% e bordo bianco al 60%', () => {
    const css = rule('.jar');
    expect(rgba(JAR_COLORS.fill)).toEqual(rgba(/background:(rgba\([^)]*\))/.exec(css)![1]));
    expect(rgba(JAR_COLORS.border)).toEqual(rgba(/border:\d+px solid (rgba\([^)]*\))/.exec(css)![1]));
  });

  test('`.jar.sel`: bordo giallo `#ffe27a` e sale di 10', () => {
    const css = rule('.jar.sel');
    expect(JAR_COLORS.selected).toBe(/border-color:(#[0-9a-f]{6})/.exec(css)![1]);
    expect(JAR.lift).toBe(num(css, /translateY\(-(\d+)px\)/));
  });

  test('`.jar i`: dischi alti 36, ellittici e larghi quanto resta dentro bordo e margine', () => {
    const css = rule('.jar i');
    expect(BALL.height).toBe(num(css, /height:(\d+)px/));
    expect(css).toContain('border-radius:50%');
    expect(css).toContain('width:100%');
    expect(BALL_WIDTH).toBe(50);
    expect(5 * BALL.height + 4 * JAR.gap + 2 * JAR.pad + 2 * JAR.border).toBeLessThanOrEqual(JAR.height);
  });

  test('`.jar.hintA`: l\'anello sta fuori dal barattolo, a 2; come `.hintA` è di 4 gialli', () => {
    expect(HINT_OUTSET).toBe(num(rule('.jar.hintA'), /outline-offset:(\d+)px/));
    expect(HINT_RING_OUTSET).toBe(HINT_OUTSET + HINT_RING.width);
  });

  test('`.pbtn` di «Annulla»: 160 di larghezza, 62 di altezza, raggio 14, testo 14, ombra piena di 4 dei bottoni', () => {
    const css = rule('.pbtn');
    expect(UNDO_BUTTON.height).toBe(num(css, /min-height:(\d+)px/));
    expect(UNDO_BUTTON.radius).toBe(num(css, /border-radius:(\d+)px/));
    expect(UNDO_BUTTON.size).toBe(num(css, /font-size:(\d+)px/));
    expect(UNDO_BUTTON.width).toBe(num(buildJars, /un\.style\.width='(\d+)px'/));
    expect(UNDO_BUTTON.shadow).toBe(num(/\nbutton\{[^}]*\}/.exec(html)![0], /box-shadow:0 (\d+)px 0/));
  });
});
