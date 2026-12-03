import { ALBUM_CARDS, ALBUM_IDS } from '../domain/album';
import { ALBUM_NAME, albumSections, cardAlbum, cardCategoryTitle } from './albumView';

describe('albumSections', () => {
  test('«Animali» ha cinque categorie nell\'ordine cani, gatti, pappagalli, pappagallini, zoo', () => {
    const sections = albumSections('animals');
    expect(sections.map((s) => s.title)).toEqual(['cat_dogs', 'cat_cats', 'cat_parrots', 'cat_budgies', 'cat_zoo']);
    expect(sections.map((s) => s.cards.length)).toEqual([10, 8, 6, 5, 12]);
  });

  test('dentro la categoria le carte vanno nell\'ordine del disegno, e insieme sono tutte e 41 una volta sola', () => {
    const sections = albumSections('animals');
    expect(sections[0].cards).toEqual(Array.from({ length: 10 }, (_, i) => `dogs${i}`));
    expect(sections[4].cards).toEqual(Array.from({ length: 12 }, (_, i) => `zoo${i}`));
    expect([...sections.flatMap((s) => s.cards)].sort()).toEqual([...ALBUM_CARDS.animals].sort());
  });

  test.each(ALBUM_IDS.slice(1))('%s: una sola sezione senza titolo con le 14 carte', (album) => {
    expect(albumSections(album)).toEqual([{ title: null, cards: ALBUM_CARDS[album] }]);
  });

  test('ogni album ha il suo nome', () => {
    expect(ALBUM_NAME).toEqual({ animals: 'islandNameAnimals', sweets: 'islandNameSweets', art: 'islandNameArt', science: 'islandNameScience', sea: 'islandNameSea', flowers: 'islandNameFlowers' });
  });
});

describe('da una carta al suo album', () => {
  test('cardAlbum trova l\'album di ogni carta e non inventa quello di un id sconosciuto', () => {
    for (const album of ALBUM_IDS) for (const id of ALBUM_CARDS[album]) expect(cardAlbum(id)).toBe(album);
    expect(cardAlbum('dogs0')).toBe('animals');
    expect(cardAlbum('sweets13')).toBe('sweets');
    expect(cardAlbum('dogs10')).toBeUndefined();
    expect(cardAlbum('nessuna')).toBeUndefined();
  });

  test('cardCategoryTitle dà la categoria delle carte di «Animali» e niente per gli album di tema', () => {
    expect(cardCategoryTitle('dogs9')).toBe('cat_dogs');
    expect(cardCategoryTitle('cats0')).toBe('cat_cats');
    expect(cardCategoryTitle('parrots5')).toBe('cat_parrots');
    expect(cardCategoryTitle('budgies4')).toBe('cat_budgies');
    expect(cardCategoryTitle('zoo11')).toBe('cat_zoo');
    expect(cardCategoryTitle('sweets0')).toBeNull();
    expect(cardCategoryTitle('nessuna')).toBeNull();
  });
});
