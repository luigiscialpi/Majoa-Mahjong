import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { DEFAULT_SETTINGS } from '../domain/settings';
import { getSoundService } from '../infrastructure/audio/soundService';
import { LanguageProvider, locale, type Language } from '../infrastructure/i18n';
import { Cardboard } from './Cardboard';
import { NewCardQueue } from './NewCardQueue';
import { SettingsProvider } from './SettingsProvider';

// Come in `SelectionBar.test.tsx`: le miniature e le mascotte disegnano con Skia, che i test non caricano
jest.mock('./miniTiles', () => {
  const React = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports
  const { View } = require('react-native'); // eslint-disable-line @typescript-eslint/no-require-imports
  return { MiniTile: ({ slot }: { slot: unknown }) => React.createElement(View, { testID: `mini-${String(slot)}` }) };
});
jest.mock('./mascots', () => ({ useMascotUri: () => 'data:image/png;base64,AAAA' }));
// Il cartone disegna il gradiente con Skia: si controlla cosa riceve
jest.mock('./Cardboard', () => {
  const React = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports
  const { View } = require('react-native'); // eslint-disable-line @typescript-eslint/no-require-imports
  return { Cardboard: jest.fn(({ children }: { children?: unknown }) => React.createElement(View, null, children)) };
});
const cardboardMock = Cardboard as unknown as jest.Mock<unknown, [{ width: number; height: number; radius: number; shadow?: number; from?: string; to?: string }]>;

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
  cardboardMock.mockClear();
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

describe('cartone della carta', () => {
  test('la carta sta su un cartone crema di raggio 14 e ombra 4, grande quanto il disegno più il margine di 4 per lato', async () => {
    await setup(['dogs0']);
    expect(cardboardMock).toHaveBeenCalledTimes(1);
    const props = cardboardMock.mock.calls[0][0];
    expect(props).toMatchObject({ width: 84 + 8, height: Math.round(84 * (54 / 42)) + 8, radius: 14, shadow: 4 });
    expect(props.from).toBeUndefined();
    expect(props.to).toBeUndefined();
  });

  test('il disegno ha 4 dp di margine dentro il cartone', async () => {
    await setup(['dogs0']);
    expect(StyleSheet.flatten(screen.getByTestId('new-card-art').props.style)).toMatchObject({ padding: 4 });
  });

  test('sotto la carta ci sono 6 dp, per l\'ombra', async () => {
    await setup(['dogs0']);
    expect(StyleSheet.flatten(screen.getByTestId('new-card-frame').props.style)).toMatchObject({ marginBottom: 6 });
  });

  test('anche la mascotte sta sul cartone e il disegno resta quello di sempre', async () => {
    await setup(['dogs5']);
    expect(cardboardMock).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('new-card-mascot')).toBeTruthy();
  });

  test('la carta dopo ha un cartone suo', async () => {
    await setup(['dogs0', 'sweets1']);
    expect(cardboardMock).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('gift-ok'));
    expect(cardboardMock.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
});
