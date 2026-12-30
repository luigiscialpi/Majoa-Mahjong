import { BackHandler } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { playRandomSession } from '../application/__fixtures__/play';
import { loadHome } from '../application/saveFlow';
import { serializeSavedGame, toSavedGame, type SavedGame } from '../application/savedGame';
import { createMemorySaveStore, type SaveStore } from '../application/saveStore';
import { DEFAULT_SETTINGS } from '../domain/settings';
import { createMemorySettingsStore } from '../application/settingsStore';
import { startSession } from '../application/session';
import type { Profile } from '../domain/profile';
import { newProgress, recordWin } from '../domain/progress';
import { serializeProgress } from '../application/progressCodec';
import { legacyLevels, toSpec } from '../infrastructure/content/legacyLevels';
import { legacyIslands } from '../infrastructure/content/legacyIslands';
import { LanguageProvider, locale, type Language } from '../infrastructure/i18n';
import { HomeScreen } from './HomeScreen';
import { SettingsProvider } from './SettingsProvider';
import { SIG, sameContent } from '../application/__fixtures__/content';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('react-native-reanimated', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { View },
    useSharedValue: (v: unknown) => ({ value: v }),
    useAnimatedStyle: (fn: () => unknown) => fn(),
    useReducedMotion: () => false,
    withRepeat: (v: unknown) => v,
    withTiming: (v: unknown) => v,
    cancelAnimation: () => {},
    Easing: { sin: (t: number) => t, inOut: (fn: (t: number) => number) => fn },
  };
});

/** Partita a metà del livello 1 salvata come livello 20, profilo Difficile, 4:12. */
function savedGame(over: Partial<SavedGame> = {}): SavedGame {
  const started = startSession({ spec: toSpec(legacyLevels[0]), profile: 'hard', seed: 7 });
  if (!started.ok) throw new Error('avvio');
  const session = { ...playRandomSession(started.value, 7, 3), seconds: 252 };
  return { ...toSavedGame(session, 20), ...over };
}
/** Il profilo si sceglie nelle Impostazioni, non più nel dettaglio dell'isola. */
const withProfile = (defaultProfile: Profile) => createMemorySettingsStore({ ...DEFAULT_SETTINGS, defaultProfile });
const storeWith = (game?: SavedGame, progress?: string) => createMemorySaveStore({ game: game ? serializeSavedGame(game) : undefined, progress });

async function mount(store: SaveStore, extra: Partial<Parameters<typeof HomeScreen>[0]> = {}, lang: Language = 'it', settingsStore = createMemorySettingsStore()) {
  const home = await loadHome(store, sameContent);
  const calls = { onPlay: jest.fn(), onResume: jest.fn(), onReload: jest.fn(async () => {}) };
  const res = await render(
    <LanguageProvider initial={lang}>
      <SettingsProvider store={settingsStore}>
        <HomeScreen home={home} store={store} {...calls} {...extra} />
      </SettingsProvider>
    </LanguageProvider>,
  );
  return { ...res, ...calls, home };
}

const press = async (testID: string) => {
  const level = /^level-(\d+)$/.exec(testID);
  if (level && screen.queryByTestId('island-map-list')) {
    const id = Number(level[1]);
    const island = legacyIslands.find((candidate) => candidate.levelIds.includes(id));
    const groupId = island?.id ?? 'tris';
    if (screen.queryByTestId('island-' + groupId)) await fireEvent.press(screen.getByTestId('island-' + groupId));
  }
  await fireEvent.press(screen.getByTestId(testID));
};

const triggerPress = (testID: string) => {
  const el = screen.getByTestId(testID);
  if (typeof el.props.onClick === 'function') {
    el.props.onClick({ defaultPrevented: false });
  } else if (typeof el.props.onResponderRelease === 'function') {
    el.props.onResponderRelease({ defaultPrevented: false });
  } else {
    throw new Error(`onClick o onResponderRelease non trovato per ${testID}`);
  }
};

const has = (testID: string) => screen.queryByTestId(testID) !== null;

function extractTextNodes(node: any): string[] {
  if (!node) return [];
  if (Array.isArray(node)) return node.flatMap(extractTextNodes);
  if (node.type === 'Text') {
    return [extractChildrenString(node.children)];
  }
  if (node.children) return extractTextNodes(node.children);
  return [];
}
function extractChildrenString(children: any): string {
  if (!children) return '';
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (Array.isArray(children)) return children.map(extractChildrenString).join('');
  if (children.children) return extractChildrenString(children.children);
  return '';
}
const texts = (): string => extractTextNodes(screen.toJSON()).join('|');

const isDisabled = (testID: string): boolean => {
  const el = screen.getByTestId(testID);
  return el.props.accessibilityState?.disabled === true || el.props.disabled === true;
};

const savedOf = async (store: SaveStore) => {
  const loaded = await store.loadGame();
  return loaded.ok ? loaded.value : 'illeggibile';
};

const requestCloseModal = async (testID: string) => {
  const dialog = screen.getByTestId(testID);
  let node: any = dialog;
  while (node && typeof node.props?.onRequestClose !== 'function') {
    node = node.parent;
  }
  if (node && node.props.onRequestClose) {
    await act(async () => {
      node.props.onRequestClose();
    });
  } else {
    throw new Error(`onRequestClose non trovato per ${testID}`);
  }
};

// Con la cache di trasformazione vuota (clone nuovo, CI) il primo disegno della schermata carica a freddo i componenti di
// React Native e dura 5-6 s, quasi tutto in `render`: non va addebitato al primo test, che ha il limite di 5 s.
beforeAll(async () => {
  const { unmount } = await mount(storeWith());
  await unmount();
}, 60_000);

describe('senza partita salvata', () => {
  test('mostra il selettore, senza scheda «Continua» né avvisi, e un livello parte subito', async () => {
    const { onPlay } = await mount(storeWith(), {}, 'it', withProfile('master'));
    expect(texts()).toContain('Majoa Mahjong');
    expect(has('continue-card')).toBe(false);
    expect(has('broken-notice')).toBe(false);
    await press('level-3');
    expect(onPlay).toHaveBeenCalledWith(3, 'master');
    expect(has('replace-dialog')).toBe(false);
  });

  test('i progressi si vedono nel selettore', async () => {
    const progress = recordWin(newProgress(), { signature: SIG, levelId: 1, stars: 3, seconds: 50, gold: 0, profile: 'normal', noTimePressure: false }).progress;
    await mount(storeWith(undefined, serializeProgress(progress)));
    expect(texts()).toContain('3 / 60 ★');
  });
});

describe('scheda «Continua»', () => {
  test('in cima: livello, profilo, tempo e tessere rimaste; un tocco riprende', async () => {
    const saved = savedGame();
    const { onResume, onPlay, home } = await mount(storeWith(saved));
    if (home.resume.kind !== 'ready') throw new Error('atteso ready');
    const t = texts();
    expect(t).toContain('Continua');
    expect(t).toContain('Livello 20');
    expect(t).toContain(`Difficile · 4:12 · ${home.resume.info.remaining} tessere`);
    expect(screen.getByTestId('continue-card').props.accessibilityLabel).toBe(`Continua: livello 20, Difficile, 4:12, ${home.resume.info.remaining} tessere`);
    await press('continue-card');
    expect(onResume).toHaveBeenCalledTimes(1);
    expect(onPlay).not.toHaveBeenCalled();
  });
});

describe('localizzazione della home', () => {
  test('la scheda «Continua» e la conferma di sostituzione seguono la lingua selezionata', async () => {
    const { home } = await mount(storeWith(savedGame()), {}, 'en');
    if (home.resume.kind !== 'ready') throw new Error('atteso ready');

    expect(screen.getByText('Continue')).toBeOnTheScreen();
    expect(screen.getByText('Level 20')).toBeOnTheScreen();
    expect(screen.getByText(`Hard · 4:12 · ${home.resume.info.remaining} tiles`)).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: `Continue: level 20, Hard, 4:12, ${home.resume.info.remaining} tiles` }),
    ).toBeOnTheScreen();

    await press('level-5');
    expect(screen.getByText('A game is in progress')).toBeOnTheScreen();
    expect(screen.getByText('Your saved game at level 20 (Hard, 4:12) will be lost.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Continue saved game' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Replace' })).toBeOnTheScreen();
  });
});

describe('conferma prima di sostituire', () => {
  test('avviare un livello con una partita salvata chiede conferma e dice cosa si perde', async () => {
    const { onPlay } = await mount(storeWith(savedGame()));
    await press('level-5');
    expect(has('replace-dialog')).toBe(true);
    const t = texts();
    expect(t).toContain('Hai una partita in corso');
    expect(t).toContain('La partita del livello 20 (Difficile, 4:12) andrà persa.');
    expect(t).toContain('Continua quella');
    expect(t).toContain('Sostituisci');
    expect(onPlay).not.toHaveBeenCalled();
  });

  test('anche per lo stesso livello e profilo della partita salvata', async () => {
    await mount(storeWith(savedGame()), {}, 'it', withProfile('hard'));
    await press('level-20');
    expect(has('replace-dialog')).toBe(true);
  });

  test('«Continua quella» riprende la salvata e non la tocca', async () => {
    const store = storeWith(savedGame());
    const { onPlay, onResume } = await mount(store);
    await press('level-5');
    await press('btn-keep');
    expect(onResume).toHaveBeenCalledTimes(1);
    expect(onPlay).not.toHaveBeenCalled();
    expect(has('replace-dialog')).toBe(false);
    expect(await savedOf(store)).not.toBeNull();
  });

  test('«Sostituisci» cancella la salvata e avvia il livello scelto con il profilo scelto', async () => {
    const store = storeWith(savedGame());
    const { onPlay, onResume } = await mount(store, {}, 'it', withProfile('master'));
    await press('level-5');
    await press('btn-replace');
    expect(onPlay).toHaveBeenCalledWith(5, 'master' satisfies Profile);
    expect(onResume).not.toHaveBeenCalled();
    expect(has('replace-dialog')).toBe(false);
    expect(await savedOf(store)).toBeNull();
  });

  test('la conferma ha un titolo per i lettori di schermo', async () => {
    await mount(storeWith(savedGame()));
    await press('level-5');
    const title = screen.getByText('Hai una partita in corso');
    expect(title.props.accessibilityRole).toBe('header');
  });

  test("se nel frattempo non c'è più una partita da riprendere la conferma sparisce", async () => {
    const store = storeWith(savedGame());
    const { home, onPlay, onResume, onReload, rerender } = await mount(store);
    await press('level-5');
    expect(has('replace-dialog')).toBe(true);
    const empty = { ...home, resume: { kind: 'none' } as const };
    await rerender(<HomeScreen home={empty} store={store} onPlay={onPlay} onResume={onResume} onReload={onReload} />);
    expect(has('replace-dialog')).toBe(false);
  });

  test('il tasto indietro chiude la conferma senza fare nulla', async () => {
    const store = storeWith(savedGame());
    const { onPlay, onResume } = await mount(store);
    await press('level-5');
    await requestCloseModal('replace-dialog');
    expect(has('replace-dialog')).toBe(false);
    expect([onPlay, onResume].map((f) => f.mock.calls.length)).toEqual([0, 0]);
    expect(await savedOf(store)).not.toBeNull();
  });

  test('mentre scrive i pulsanti sono disattivati, poi la partita parte', async () => {
    const base = storeWith(savedGame());
    let release!: () => void;
    const store: SaveStore = { ...base, clearGame: () => new Promise((resolve) => (release = () => resolve({ ok: true, value: undefined }))) };
    const { onPlay } = await mount(store);
    await press('level-5');
    expect([isDisabled('btn-keep'), isDisabled('btn-replace')]).toEqual([false, false]);
    await act(async () => {
      triggerPress('btn-replace');
    });
    expect([isDisabled('btn-keep'), isDisabled('btn-replace')]).toEqual([true, true]);
    expect(onPlay).not.toHaveBeenCalled();
    await act(async () => {
      release();
    });
    expect(onPlay).toHaveBeenCalledWith(5, 'normal');
  });
});

describe('partita salvata illeggibile', () => {
  const broken = () => createMemorySaveStore({ game: 'xx' });

  test('avviso con «Ricomincia»; i livelli partono senza conferma', async () => {
    const { onPlay } = await mount(broken());
    expect(texts()).toContain('Non riesco a riprendere la partita salvata');
    expect(has('continue-card')).toBe(false);
    await press('level-4');
    expect(onPlay).toHaveBeenCalledWith(4, 'normal');
    expect(has('replace-dialog')).toBe(false);
  });

  test('«Ricomincia» senza sapere quale livello era: scarta e resta nella home', async () => {
    const store = broken();
    const { onPlay, onReload } = await mount(store);
    await press('btn-restart-saved');
    expect(onPlay).not.toHaveBeenCalled();
    expect(onReload).toHaveBeenCalledTimes(1);
    expect(await savedOf(store)).toBeNull();
  });

  test('«Ricomincia» di una partita che si leggeva: riavvia lo stesso livello e profilo', async () => {
    const store = storeWith(savedGame({ fingerprint: '0000000000000000' }));
    const { onPlay, onReload, home } = await mount(store);
    expect(home.resume.kind).toBe('broken');
    await press('btn-restart-saved');
    expect(onPlay).toHaveBeenCalledWith(20, 'hard');
    expect(onReload).not.toHaveBeenCalled();
    expect(await savedOf(store)).toBeNull();
  });

  test('se il livello salvato ha un ID generato lo riavvia', async () => {
    const store = storeWith(savedGame({ levelId: 999, fingerprint: '0000000000000000' }));
    const { onPlay, onReload } = await mount(store);
    await press('btn-restart-saved');
    expect(onPlay).toHaveBeenCalledWith(999, 'hard');
    expect(onReload).not.toHaveBeenCalled();
  });

  test('mentre scarta, «Ricomincia» è disattivato', async () => {
    const base = broken();
    let release!: () => void;
    const store: SaveStore = { ...base, clearGame: () => new Promise((resolve) => (release = () => resolve({ ok: true, value: undefined }))) };
    const { onReload } = await mount(store);
    await act(async () => {
      triggerPress('btn-restart-saved');
    });
    expect(isDisabled('btn-restart-saved')).toBe(true);
    await act(async () => {
      release();
    });
    expect(onReload).toHaveBeenCalledTimes(1);
    expect(isDisabled('btn-restart-saved')).toBe(false);
  });
});

describe('progressi illeggibili', () => {
  const unreadable = () => storeWith(savedGame(), '{');

  test('schermata con «Riprova» e «Riparti da zero», senza selettore', async () => {
    const { onReload } = await mount(unreadable());
    expect(has('progress-error')).toBe(true);
    const t = texts();
    expect(t).toContain('Non riesco a leggere i tuoi progressi');
    expect(t).toContain('Puoi riprovare oppure ripartire da zero.');
    expect(has('level-1')).toBe(false);
    expect(has('continue-card')).toBe(false);
    await press('btn-progress-retry');
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  test('«Riparti da zero» chiede conferma e dice cosa si perde; «Annulla» non tocca nulla', async () => {
    const store = unreadable();
    const { onReload } = await mount(store);
    await press('btn-progress-reset');
    const t = texts();
    expect(t).toContain('Cancellare tutto?');
    expect(t).toContain('Perderai stelle, record e monete.');
    await press('btn-reset-cancel');
    expect(has('reset-dialog')).toBe(false);
    expect((await store.loadProgress()).ok).toBe(false);
    expect(await savedOf(store)).not.toBeNull();
    expect(onReload).not.toHaveBeenCalled();
  });

  test('il tasto indietro chiude la conferma senza cancellare', async () => {
    const store = unreadable();
    await mount(store);
    await press('btn-progress-reset');
    await requestCloseModal('reset-dialog');
    expect(has('reset-dialog')).toBe(false);
    expect((await store.loadProgress()).ok).toBe(false);
  });

  test('«Cancella tutto» riporta i progressi iniziali, toglie la partita e rilegge', async () => {
    const store = unreadable();
    const { onReload } = await mount(store);
    await press('btn-progress-reset');
    await press('btn-reset-confirm');
    expect(await store.loadProgress()).toEqual({ ok: true, value: newProgress() });
    expect(await savedOf(store)).toBeNull();
    expect(onReload).toHaveBeenCalledTimes(1);
    expect(has('reset-dialog')).toBe(false);
  });

  test("«Annulla» è l'azione in rilievo e i pulsanti si disattivano mentre cancella", async () => {
    const base = unreadable();
    let release!: () => void;
    const store: SaveStore = { ...base, resetAll: () => new Promise((resolve) => (release = () => resolve({ ok: true, value: undefined }))) };
    await mount(store);
    await press('btn-progress-reset');
    const cancelBtn = screen.getByTestId('btn-reset-cancel');
    expect(cancelBtn).toBeOnTheScreen();
    await act(async () => {
      triggerPress('btn-reset-confirm');
    });
    expect([isDisabled('btn-reset-cancel'), isDisabled('btn-reset-confirm')]).toEqual([true, true]);
    await act(async () => {
      release();
    });
    expect(isDisabled('btn-progress-retry')).toBe(false);
  });
});

describe('spiegazione dei Tris prima del livello', () => {
  /** Progressi con tutto il primo gruppo di livelli a tre stelle: l'isola successiva è aperta e il suo primo livello (21) è un Tris. */
  const opened = () => {
    let progress = newProgress();
    for (let id = 1; id <= 20; id++) progress = recordWin(progress, { signature: SIG, levelId: id, stars: 3, seconds: 50, gold: 0, profile: 'normal', noTimePressure: false }).progress;
    return serializeProgress(progress);
  };
  const storedSettings = async (settingsStore: ReturnType<typeof createMemorySettingsStore>) => (await settingsStore.loadSettings()).introsDismissed;
  const requestClose = (testID: string) => fireEvent(screen.getByTestId(testID), 'requestClose');

  test('avviare un Tris mostra la spiegazione prima di partire: titolo, testo e spunta spenta', async () => {
    const { onPlay } = await mount(storeWith(undefined, opened()));
    await press('level-21');
    expect(has('intro-dialog')).toBe(true);
    expect(onPlay).not.toHaveBeenCalled();
    const entry = locale('it').intro[91]!;
    expect(texts()).toContain(entry.t);
    expect(screen.getByTestId('intro-dont-show').props.accessibilityState.checked).toBe(false);
  });

  test('«Gioca» avvia il livello con il profilo scelto e chiude la finestra', async () => {
    const { onPlay } = await mount(storeWith(undefined, opened()), {}, 'it', createMemorySettingsStore({ ...DEFAULT_SETTINGS, defaultProfile: 'hard' }));
    await press('level-21');
    await fireEvent.press(screen.getByTestId('btn-intro-play'));
    expect(onPlay).toHaveBeenCalledTimes(1);
    expect(onPlay).toHaveBeenCalledWith(21, 'hard');
    expect(has('intro-dialog')).toBe(false);
  });

  test('senza la spunta torna a ogni Tris, e non si salva nulla', async () => {
    const settingsStore = createMemorySettingsStore();
    const { onPlay } = await mount(storeWith(undefined, opened()), {}, 'it', settingsStore);
    await press('level-21');
    await fireEvent.press(screen.getByTestId('btn-intro-play'));
    await press('level-21');
    expect(has('intro-dialog')).toBe(true); // ancora
    expect(onPlay).toHaveBeenCalledTimes(1);
    expect(await storedSettings(settingsStore)).toEqual([]);
  });

  test('con la spunta la spiegazione non compare più: si salva nelle impostazioni e il Tris parte subito', async () => {
    const settingsStore = createMemorySettingsStore();
    const { onPlay } = await mount(storeWith(undefined, opened()), {}, 'it', settingsStore);
    await press('level-21');
    await fireEvent.press(screen.getByTestId('intro-dont-show'));
    await fireEvent.press(screen.getByTestId('btn-intro-play'));
    expect(onPlay).toHaveBeenCalledTimes(1);
    expect(await storedSettings(settingsStore)).toEqual(['tris']);
    await press('level-21');
    expect(has('intro-dialog')).toBe(false);
    expect(onPlay).toHaveBeenCalledTimes(2);
  });

  test('una spiegazione già nascosta nelle impostazioni non compare nemmeno alla prima volta', async () => {
    const settingsStore = createMemorySettingsStore({ ...DEFAULT_SETTINGS, introsDismissed: ['tris'] });
    const { onPlay } = await mount(storeWith(undefined, opened()), {}, 'it', settingsStore);
    await press('level-21');
    expect(has('intro-dialog')).toBe(false);
    expect(onPlay).toHaveBeenCalledWith(21, 'normal');
  });

  test('un livello a coppie parte subito, senza finestra', async () => {
    const { onPlay } = await mount(storeWith(undefined, opened()));
    await press('level-22');
    expect(has('intro-dialog')).toBe(false);
    expect(onPlay).toHaveBeenCalledWith(22, 'normal');
  });

  test('chiudere la finestra (indietro) non avvia nulla né salva nulla', async () => {
    const settingsStore = createMemorySettingsStore();
    const { onPlay } = await mount(storeWith(undefined, opened()), {}, 'it', settingsStore);
    await press('level-21');
    await fireEvent.press(screen.getByTestId('intro-dont-show')); // anche con la spunta messa
    await requestClose('intro-dialog');
    expect(has('intro-dialog')).toBe(false);
    expect(onPlay).not.toHaveBeenCalled();
    expect(await storedSettings(settingsStore)).toEqual([]);
  });

  test('con una partita salvata la spiegazione viene prima: chiuderla non fa perdere la partita; poi si chiede di sostituirla', async () => {
    const store = storeWith(savedGame(), opened());
    const { onPlay } = await mount(store);
    await press('level-21');
    expect(has('intro-dialog')).toBe(true);
    expect(has('replace-dialog')).toBe(false);
    await requestClose('intro-dialog');
    expect(await savedOf(store)).not.toBe('illeggibile');
    expect(has('replace-dialog')).toBe(false);
    await press('level-21');
    await fireEvent.press(screen.getByTestId('btn-intro-play'));
    expect(has('replace-dialog')).toBe(true); // dopo la spiegazione, la domanda sulla partita salvata
    expect(onPlay).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('btn-replace'));
    expect(onPlay).toHaveBeenCalledWith(21, 'normal');
  });

  test('la spiegazione è nella lingua attiva', async () => {
    await mount(storeWith(undefined, opened()), {}, 'en');
    await press('level-21');
    expect(texts()).toContain(locale('en').intro[91]!.t);
    expect(texts()).toContain("Don't show this explanation again");
  });
});

describe('tasto Indietro e conferma chiusura app', () => {
  function captureBack() {
    const handlers: Array<() => boolean | null | undefined> = [];
    const addSpy = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((event, handler) => {
      const fn = () => (handler as () => boolean | null | undefined)();
      if (event === 'hardwareBackPress') handlers.push(fn);
      return {
        remove: () => {
          const idx = handlers.indexOf(fn);
          if (idx >= 0) handlers.splice(idx, 1);
        },
      };
    });
    const exitSpy = jest.spyOn(BackHandler, 'exitApp').mockImplementation(() => {});
    const triggerBack = async () => {
      let handled = false;
      await act(async () => {
        for (let i = handlers.length - 1; i >= 0; i--) {
          if (handlers[i]()) {
            handled = true;
            break;
          }
        }
      });
      return handled;
    };
    return { addSpy, exitSpy, triggerBack, cleanup: () => { addSpy.mockRestore(); exitSpy.mockRestore(); } };
  }

  test('da un’isola aperta Indietro torna alla mappa senza aprire la conferma di uscita', async () => {
    const back = captureBack();
    try {
      await mount(storeWith());
      await fireEvent.press(screen.getByTestId('island-prologue'));
      expect(has('island-level-grid')).toBe(true);
      expect(await back.triggerBack()).toBe(true);
      expect(has('island-level-grid')).toBe(false);
      expect(has('island-map-list')).toBe(true);
      expect(has('exit-dialog')).toBe(false);
    } finally {
      back.cleanup();
    }
  });

  test('alla radice della mappa Indietro chiede conferma: Resta chiude, Esci chiama exitApp', async () => {
    const back = captureBack();
    try {
      await mount(storeWith());
      expect(await back.triggerBack()).toBe(true);
      expect(has('exit-dialog')).toBe(true);
      await fireEvent.press(screen.getByTestId('btn-exit-stay'));
      expect(has('exit-dialog')).toBe(false);
      expect(back.exitSpy).not.toHaveBeenCalled();

      expect(await back.triggerBack()).toBe(true);
      await fireEvent.press(screen.getByTestId('btn-exit-confirm'));
      expect(back.exitSpy).toHaveBeenCalledTimes(1);
    } finally {
      back.cleanup();
    }
  });
});
