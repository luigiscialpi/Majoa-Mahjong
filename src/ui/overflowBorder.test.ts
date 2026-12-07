// Su Android Fabric una vista con `overflow: 'hidden'` e senza `borderWidth` ha `NaN` nei `BorderInsets` e ritaglia i figli:
// la carta girata di Memory restava bianca (corretto in 023814d). Ogni stile con `overflow: 'hidden'` deve quindi dire
// anche `borderWidth` (0 se non serve), e le varianti lo cambiano solo se serve un bordo.
// Tipi minimi: il progetto non ha quelli di Node
type Entry = { name: string; isDirectory(): boolean };
const fs: { readFileSync(file: string, encoding: string): string; readdirSync(dir: string, options: { withFileTypes: true }): Entry[] } = jest.requireActual('fs');
const path: { join(...parts: string[]): string } = jest.requireActual('path');

/** Toglie i commenti, così un `overflow: 'hidden'` citato in un commento non conta. */
const withoutComments = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|\s)\/\/.*$/gm, '$1');

/** Le righe (da 1) degli oggetti con `overflow: 'hidden'` ma senza `borderWidth`, anche con oggetti dentro. */
function missingBorderWidth(raw: string): number[] {
  const source = withoutComments(raw);
  const lines: number[] = [];
  for (const hit of source.matchAll(/overflow\s*:\s*['"]hidden['"]/g)) {
    const index = hit.index ?? 0;
    let start = index;
    for (let depth = 0; start > 0; ) {
      start--;
      if (source[start] === '}') depth++;
      else if (source[start] === '{') {
        if (depth === 0) break;
        depth--;
      }
    }
    let end = index;
    for (let depth = 0; end < source.length; end++) {
      if (source[end] === '{') depth++;
      else if (source[end] === '}') {
        if (depth === 0) break;
        depth--;
      }
    }
    if (!/\bborderWidth\s*:/.test(source.slice(start, end + 1))) lines.push(source.slice(0, index).split('\n').length);
  }
  return lines;
}

describe('missingBorderWidth', () => {
  test('uno stile con overflow hidden e senza borderWidth si segnala', () => {
    expect(missingBorderWidth("const s = { a: 1, overflow: 'hidden' };")).toEqual([1]);
    expect(missingBorderWidth('const s = { overflow: "hidden" };')).toEqual([1]);
  });

  test('con borderWidth, prima o dopo, anche 0, non si segnala', () => {
    expect(missingBorderWidth("const s = { overflow: 'hidden', borderWidth: 0 };")).toEqual([]);
    expect(missingBorderWidth("const s = { borderWidth: 2, a: 1, overflow: 'hidden' };")).toEqual([]);
  });

  test('uno stile senza overflow hidden non conta, con o senza borderWidth', () => {
    expect(missingBorderWidth("const s = { overflow: 'visible' };\nconst t = { borderRadius: 9 };")).toEqual([]);
  });

  test('con oggetti dentro lo stile (ombre, trasformazioni) lo stile giusto si riconosce', () => {
    const source = ["const styles = {", "  a: { shadowOffset: { width: 0, height: 2 }, overflow: 'hidden' },", "  b: { overflow: 'hidden', shadowOffset: { width: 0, height: 2 }, borderWidth: 0 },", '};'].join('\n');
    expect(missingBorderWidth(source)).toEqual([2]);
  });

  test('stili vicini: il borderWidth di uno non copre l\'altro', () => {
    expect(missingBorderWidth("const s = { a: { borderWidth: 1 }, b: { overflow: 'hidden' } };")).toEqual([1]);
    expect(missingBorderWidth(["const s = {", "  a: { borderWidth: 1 },", "  b: { overflow: 'hidden' },", '};'].join('\n'))).toEqual([3]);
  });

  test('un commento che cita overflow hidden non conta', () => {
    expect(missingBorderWidth("// overflow: 'hidden' senza bordo\nconst s = { a: 1 };")).toEqual([]);
    expect(missingBorderWidth("/* overflow: 'hidden' */ const s = { a: 1 };")).toEqual([]);
  });

  test('la riga si conta dall\'inizio del file', () => {
    expect(missingBorderWidth(["const x = 1;", "const y = 2;", "const s = { overflow: 'hidden' };"].join('\n'))).toEqual([3]);
  });
});

function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sources(full);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

describe('il codice dell\'app', () => {
  test('ogni stile con overflow hidden ha un borderWidth esplicito', () => {
    const offenders = sources('src').flatMap((file) => missingBorderWidth(fs.readFileSync(file, 'utf8')).map((line) => `${file}:${line}`));
    expect(offenders).toEqual([]);
  });
});
