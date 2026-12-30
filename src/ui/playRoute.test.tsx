import { act, render } from '@testing-library/react-native';
import GameSettings from '../app/game-settings';
import Play from '../app/play';

// Le rotte della partita: dove portano le Impostazioni e «Livello N ▶», e quando la partita è coperta. La navigazione è finta.
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true };
const mockFocus: { effect: (() => (() => void) | void) | null } = { effect: null };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({ level: '1', profile: 'normal' }),
  useFocusEffect: (effect: () => (() => void) | void) => {
    mockFocus.effect = effect;
  },
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('./SaveProvider', () => ({ useSaves: () => ({ store: {}, home: { progress: { ok: true, value: jest.requireActual('../domain/progress').newProgress() }, resume: { kind: 'none' } }, setProgress: () => {} }) }));
jest.mock('./SettingsProvider', () => ({ useSettings: () => ({ settings: { ...jest.requireActual('../domain/settings').DEFAULT_SETTINGS, defaultProfile: 'hard' } }) }));
type GameProps = { isFocused: boolean; onNext: (id: number) => void; onOpenSettings: () => void };
const mockGame: { props: GameProps | null } = { props: null };
jest.mock('./GameScreen', () => ({ GameScreen: (props: GameProps) => ((mockGame.props = props), null) }));
const mockSettings: { onBack: (() => void) | null } = { onBack: null };
jest.mock('./SettingsScreen', () => ({ SettingsScreen: ({ onBack }: { onBack: () => void }) => ((mockSettings.onBack = onBack), null) }));

beforeEach(() => {
  mockRouter.push.mockClear();
  mockRouter.replace.mockClear();
  mockRouter.back.mockClear();
});

test('⚙ apre le Impostazioni della partita, non la scheda `/settings`', async () => {
  await render(<Play />);
  await act(async () => mockGame.props!.onOpenSettings());
  expect(mockRouter.push).toHaveBeenCalledWith('/game-settings');
});

test('«Livello N ▶» sostituisce la partita con quella nuova, al profilo scelto nelle Impostazioni', async () => {
  await render(<Play />);
  await act(async () => mockGame.props!.onNext(2));
  expect(mockRouter.replace).toHaveBeenCalledWith('/play?level=2&profile=hard');
  expect(mockRouter.push).not.toHaveBeenCalled();
});

test('la partita sa quando un\'altra schermata la copre', async () => {
  await render(<Play />);
  expect(mockGame.props!.isFocused).toBe(true);
  let blur: (() => void) | void;
  await act(async () => {
    blur = mockFocus.effect!();
  });
  expect(mockGame.props!.isFocused).toBe(true);
  await act(async () => blur!());
  expect(mockGame.props!.isFocused).toBe(false);
});

test('dalle Impostazioni della partita Indietro torna alla partita', async () => {
  await render(<GameSettings />);
  await act(async () => mockSettings.onBack!());
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
});
