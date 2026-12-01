import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { ALBUM_CARDS } from '../domain/album';
import { newProgress, type IslandInfo, type Progress } from '../domain/progress';
import { LanguageProvider, type Language } from '../infrastructure/i18n';
import { AlbumScreen } from './AlbumScreen';

// Come in `SelectionBar.test.tsx`: le miniature e le mascotte disegnano con Skia, che i test non caricano
jest.mock('./miniTiles', () => {
  const React = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports
  const { View } = require('react-native'); // eslint-disable-line @typescript-eslint/no-require-imports
  return { MiniTile: ({ slot }: { slot: unknown }) => React.createElement(View, { testID: `mini-${String(slot)}` }) };
});
jest.mock('./mascots', () => ({ useMascotUri: () => 'data:image/png;base64,AAAA' }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.setTimeout(20_000);

const ISLANDS: IslandInfo[] = [
  { id: 'animals', levelIds: [1, 2, 3, 4], gift: 3, album: 'animals' },
  { id: 'sweets', levelIds: [5, 6, 7, 8], gift: 5, album: 'sweets', bossLevelIds: [8] },
];

const progressWith = (stars: Record<number, number>, giftCards: string[] = []): Progress => ({
  ...newProgress(),
  giftCards,
  levels: Object.fromEntries(Object.entries(stars).map(([id, s]) => [id, { stars: s, bestSeconds: null, gold: 0, profile: null }])),
});

const card = (id: string) => `album-card-${id}`;
const ownedCount = () => screen.getAllByTestId(/^album-card-/).length - screen.queryAllByText('???').length;

async function setup(progress: Progress = newProgress(), language: Language = 'it') {
  await render(
    <LanguageProvider initial={language}>
      <AlbumScreen progress={progress} islands={ISLANDS} />
    </LanguageProvider>,
  );
}

describe('album Animali', () => {
  test('si apre su «Animali»: titolo, contatori, le cinque categorie e 41 carte tutte «???»', async () => {
    await setup();
    expect(screen.getByText('Album')).toBeTruthy();
    expect(screen.getByTestId('album-total').props.children).toBe('0/111 carte');
    expect(screen.getByTestId('album-count').props.children).toBe('0/41 carte');
    for (const name of ['Cani', 'Gatti', 'Pappagalli', 'Pappagallini', 'Zoo']) expect(screen.getByText(name)).toBeTruthy();
    expect(screen.getAllByTestId(/^album-card-/)).toHaveLength(41);
    expect(screen.getAllByText('???')).toHaveLength(41);
    expect(screen.queryByTestId('album-done')).toBeNull();
  });

  test('le carte regalate e quelle guadagnate giocando mostrano il loro disegno, le altre restano «???»', async () => {
    // 8 stelle in tutto: una carta giocata (la prima dell'ordine fisso che manca: dogs0 è regalata, quindi cats0)
    await setup(progressWith({ 1: 3, 2: 3, 3: 2 }, ['dogs0', 'zoo3']));
    expect(within(screen.getByTestId(card('dogs0'))).getByTestId('mini-1')).toBeTruthy();
    expect(within(screen.getByTestId(card('zoo3'))).getByTestId('mini-10')).toBeTruthy();
    expect(within(screen.getByTestId(card('cats0'))).getByTestId('mini-0')).toBeTruthy();
    expect(ownedCount()).toBe(3);
    expect(screen.getAllByText('???')).toHaveLength(38);
    expect(screen.getByTestId('album-count').props.children).toBe('3/41 carte');
    expect(screen.getByTestId('album-total').props.children).toBe('3/111 carte');
  });

  test('le mascotte sono carte: Collie e Shetland tra i cani, la Siamese a pelo lungo tra i gatti', async () => {
    await setup(progressWith({}, ['dogs5', 'dogs6', 'cats4']));
    for (const id of ['dogs5', 'dogs6', 'cats4']) expect(within(screen.getByTestId(card(id))).getByTestId(`album-mascot-${id}`)).toBeTruthy();
    expect(screen.queryByTestId('album-mascot-dogs0')).toBeNull();
  });

  test('i nomi per il lettore di schermo: «Carta n» se c\'è, «Carta n: ???» se manca', async () => {
    await setup(progressWith({}, ['dogs1']));
    expect(screen.getByTestId(card('dogs0')).props.accessibilityLabel).toBe('Carta 1: ???');
    expect(screen.getByTestId(card('dogs1')).props.accessibilityLabel).toBe('Carta 2');
  });
});

describe('album di tema', () => {
  test('toccando «Dolci» si vedono le sue 14 carte, senza categorie', async () => {
    await setup();
    await fireEvent.press(screen.getByTestId('album-tab-sweets'));
    expect(screen.getAllByTestId(/^album-card-/)).toHaveLength(14);
    expect(screen.getByTestId(card('sweets0'))).toBeTruthy();
    expect(screen.queryByTestId(card('dogs0'))).toBeNull();
    expect(screen.queryByText('Cani')).toBeNull();
    expect(screen.getByTestId('album-count').props.children).toBe('0/14 carte');
    expect(screen.getByTestId('album-tab-sweets').props.accessibilityState.selected).toBe(true);
    expect(screen.getByTestId('album-tab-animals').props.accessibilityState.selected).toBe(false);
  });

  test('ogni scheda dice quante carte ha: nell\'isola di tema contano stelle e boss, e le carte regalate', async () => {
    // isola dolci: 10 stelle (2 carte) più il boss vinto (1) = 3 carte giocate, più la regalata sweets2 che si salta
    await setup(progressWith({ 5: 3, 6: 3, 7: 3, 8: 1 }, ['sweets2']));
    expect(screen.getByTestId('album-tab-sweets-count').props.children).toBe('4/14');
    expect(screen.getByTestId('album-tab-art-count').props.children).toBe('0/14');
    expect(screen.getByTestId('album-tab-animals-count').props.children).toBe('1/41'); // 13 stelle in tutto: 1 carta giocata
    expect(screen.getByTestId('album-total').props.children).toBe('5/111 carte');
    await fireEvent.press(screen.getByTestId('album-tab-sweets'));
    for (const id of ['sweets0', 'sweets1', 'sweets2', 'sweets3']) expect(within(screen.getByTestId(card(id))).getByTestId('mini-' + (40 + Number(id.slice(6))))).toBeTruthy();
    expect(screen.getAllByText('???')).toHaveLength(10);
  });

  test('con tutte le carte compare il complimento', async () => {
    await setup(progressWith({}, [...ALBUM_CARDS.sweets]));
    expect(screen.queryByTestId('album-done')).toBeNull(); // si apre su «Animali», che è incompleto
    await fireEvent.press(screen.getByTestId('album-tab-sweets'));
    expect(screen.getByTestId('album-done')).toBeTruthy();
    expect(screen.getByTestId('album-count').props.children).toBe('14/14 carte');
  });

  test('si legge anche in inglese', async () => {
    await setup(newProgress(), 'en');
    expect(screen.getByTestId('album-tab-animals')).toBeTruthy();
    expect(screen.getAllByText('Animals').length).toBeGreaterThan(0);
    expect(screen.getByText('Sweets')).toBeTruthy();
  });
});
