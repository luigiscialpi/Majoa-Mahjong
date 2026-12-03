import { fireEvent, render, screen } from '@testing-library/react-native';
import { DEFAULT_SETTINGS } from '../domain/settings';
import { getSoundService } from '../infrastructure/audio/soundService';
import { LanguageProvider, locale, type Language } from '../infrastructure/i18n';
import { NewCardQueue } from './NewCardQueue';
import { SettingsProvider } from './SettingsProvider';

// Come in `SelectionBar.test.tsx`: le miniature e le mascotte disegnano con Skia, che i test non caricano
jest.mock('./miniTiles', () => {
  const React = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports
  const { View } = require('react-native'); // eslint-disable-line @typescript-eslint/no-require-imports
  return { MiniTile: ({ slot }: { slot: unknown }) => React.createElement(View, { testID: `mini-${String(slot)}` }) };
});
jest.mock('./mascots', () => ({ useMascotUri: () => 'data:image/png;base64,AAAA' }));

jest.setTimeout(30_000);

const it = locale('it');
const title = 'Nuova carta!';
const body = () => screen.getByTestId('gift-body').props.children as string;

async function setup(cards: readonly string[], lang: Language = 'it') {
  await render(
    <LanguageProvider initial={lang}>
      <SettingsProvider initial={DEFAULT_SETTINGS}>
        <NewCardQueue cards={cards} />
      </SettingsProvider>
    </LanguageProvider>,
  );
}

beforeEach(() => {
  jest.spyOn(getSoundService(), 'play').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('NewCardQueue', () => {
  test('una finestra per ogni carta, nell\'ordine: titolo, album o categoria e nome, poi si passa alla successiva', async () => {
    await setup(['dogs0', 'sweets1', 'zoo3']);
    expect(screen.getByTestId('gift-title').props.children).toBe(title);
    expect(body()).toBe(`Cani\n${it.tn[1]}`); // dogs0 è il disegno 1
    expect(screen.getByTestId('mini-1')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('gift-ok'));
    expect(body()).toBe(`Dolci\n${it.tn[41]}`); // sweets1 è il disegno 41
    expect(screen.getByTestId('mini-41')).toBeTruthy();
    expect(screen.queryByTestId('mini-1')).toBeNull();
    await fireEvent.press(screen.getByTestId('gift-ok'));
    expect(body()).toBe(`Zoo\n${it.tn[10]}`); // zoo3 è il disegno 10
    await fireEvent.press(screen.getByTestId('gift-ok'));
    expect(screen.queryByTestId('gift-title')).toBeNull();
  });

  test('le mascotte hanno il loro nome e il loro disegno, e la carta prende il posto della mascotte dell\'app', async () => {
    await setup(['dogs5', 'cats4']);
    expect(body()).toBe('Cani\nCollie');
    expect(screen.getByTestId('new-card-mascot')).toBeTruthy();
    expect(screen.queryByTestId('gift-mascot')).toBeNull();
    await fireEvent.press(screen.getByTestId('gift-ok'));
    expect(body()).toBe('Gatti\nSiamese a pelo lungo');
  });

  test('suona «win» a ogni finestra', async () => {
    const play = jest.spyOn(getSoundService(), 'play').mockImplementation(() => {});
    await setup(['dogs0', 'dogs1']);
    expect(play).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('gift-ok'));
    expect(play).toHaveBeenCalledTimes(2);
    expect(play).toHaveBeenCalledWith('win');
  });

  test('salta le carte sconosciute e senza carte non mostra niente', async () => {
    await setup(['nessuna', 'sweets0', 'dogs99']);
    expect(body()).toBe(`Dolci\n${it.tn[40]}`);
    await fireEvent.press(screen.getByTestId('gift-ok'));
    expect(screen.queryByTestId('gift-title')).toBeNull();
  });

  test('senza carte non c\'è niente', async () => {
    await setup([]);
    expect(screen.queryByTestId('gift-title')).toBeNull();
  });

  test('nella lingua attiva: titolo, album e nome', async () => {
    await setup(['sweets2', 'dogs5'], 'en');
    expect(screen.getByTestId('gift-title').props.children).toBe(locale('en').albNew);
    expect(body()).toBe(`${locale('en').islandNameSweets}\n${locale('en').tn[42]}`);
    await fireEvent.press(screen.getByTestId('gift-ok'));
    expect(body()).toBe(`${locale('en').cat_dogs}\n${locale('en').mc_collie}`);
  });
});
