import { ALBUM_CARDS, ALBUM_IDS, type AlbumId } from '../domain/album';

/** Nome di ogni album nel dizionario: gli stessi nomi delle isole (`islandName…`). */
export const ALBUM_NAME = {
  animals: 'islandNameAnimals',
  sweets: 'islandNameSweets',
  art: 'islandNameArt',
  science: 'islandNameScience',
  sea: 'islandNameSea',
  flowers: 'islandNameFlowers',
} as const satisfies Record<AlbumId, string>;

/** Le categorie dell'album «Animali», nell'ordine in cui si mostrano. */
const ANIMAL_CATEGORIES = ['dogs', 'cats', 'parrots', 'budgies', 'zoo'] as const;

export type AlbumSection = {
  /** Titolo della sezione nel dizionario; assente negli album di tema, che hanno una sola sezione. */
  title: `cat_${(typeof ANIMAL_CATEGORIES)[number]}` | null;
  cards: readonly string[];
};

/**
 * Come si mostra un album: «Animali» a categorie (cani, gatti, pappagalli, pappagallini, zoo) con le carte nell'ordine del
 * disegno, gli album di tema in un'unica griglia. L'ordine delle carte guadagnate giocando è un altro (`ALBUM_CARDS`).
 */
export function albumSections(album: AlbumId): AlbumSection[] {
  if (album !== 'animals') return [{ title: null, cards: ALBUM_CARDS[album] }];
  return ANIMAL_CATEGORIES.map((category) => ({
    title: `cat_${category}` as const,
    // l'ordine di `ALBUM_CARDS` gira tra le categorie ma dentro ognuna va già nell'ordine del disegno
    cards: ALBUM_CARDS.animals.filter((id) => id.startsWith(category)),
  }));
}

/** L'album che contiene la carta `cardId`, o `undefined` se non è di nessun album. */
export function cardAlbum(cardId: string): AlbumId | undefined {
  return ALBUM_IDS.find((album) => ALBUM_CARDS[album].includes(cardId));
}

/** Il titolo della categoria di una carta di «Animali» (`cat_dogs`, ...); `null` per le carte degli album di tema. */
export function cardCategoryTitle(cardId: string): AlbumSection['title'] {
  return albumSections('animals').find((section) => section.cards.includes(cardId))?.title ?? null;
}
