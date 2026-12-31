// I test che controllano il codice dell'app leggono i file. Tipi minimi: il progetto non ha quelli di Node
type Entry = { name: string; isDirectory(): boolean };
const fs: { readFileSync(file: string, encoding: string): string; readdirSync(dir: string, options: { withFileTypes: true }): Entry[] } = jest.requireActual('fs');
const path: { join(...parts: string[]): string } = jest.requireActual('path');

/** I file `.ts` e `.tsx` sotto `dir`, senza i test. */
export function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sources(full);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

export const read = (file: string): string => fs.readFileSync(file, 'utf8');
