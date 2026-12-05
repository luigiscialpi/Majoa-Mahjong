import { act, render } from '@testing-library/react-native';
import { createMemorySettingsStore } from '../application/settingsStore';
import type { Feedback, Phase } from '../application/session';
import { DEFAULT_SETTINGS, type Settings } from '../domain/settings';
import { createFakeSoundService as createMockService } from '../infrastructure/audio/fakeSoundService';
import { setSoundService, type SoundService } from '../infrastructure/audio/soundService';
import { SettingsProvider } from './SettingsProvider';
import { useGameAudio } from './useGameAudio';

function Harness(props: {
  feedback: Feedback | null;
  seq: number;
  phase: Phase;
  revealingCount?: number;
  soundEnabled?: boolean;
  hapticsEnabled?: boolean;
  service: SoundService;
  now?: () => number;
}) {
  useGameAudio(props);
  return null;
}

describe('useGameAudio', () => {
  test('all’avvio suona start', async () => {
    const { service, played } = createMockService();
    await render(<Harness feedback={null} seq={0} phase="playing" service={service} />);
    expect(played).toContain('start');
  });

  test('selezione e rifiuto emettono suoni e aptica corretti', async () => {
    const { service, played, haptics } = createMockService();
    const { rerender } = await render(<Harness feedback={null} seq={0} phase="playing" service={service} />);

    await rerender(<Harness feedback={{ kind: 'selected' }} seq={1} phase="playing" service={service} />);
    expect(played).toContain('select');
    expect(haptics).toContain('light');

    await rerender(<Harness feedback={{ kind: 'rejected', reason: 'locked' }} seq={2} phase="playing" service={service} />);
    expect(played).toContain('blocked');
    expect(haptics).toContain('warning');
  });

  test('abbinamenti consecutivi scalano la combo e suonano oro e sblocco', async () => {
    const { service, played, matches, haptics } = createMockService();
    let time = 1000;
    const now = () => time;

    const { rerender } = await render(<Harness feedback={null} seq={0} phase="playing" service={service} now={now} />);

    // Primo match
    await rerender(
      <Harness
        feedback={{ kind: 'matched', group: [0, 1], gold: 0, unlocked: false }}
        seq={1}
        phase="playing"
        service={service}
        now={now}
      />,
    );
    expect(matches).toEqual([0]);
    expect(played).toContain('match_0');
    expect(haptics).toContain('light');

    // Secondo match dopo 500 ms (entro la finestra di 4.5s)
    time += 500;
    await rerender(
      <Harness
        feedback={{ kind: 'matched', group: [2, 3], gold: 1, unlocked: true }}
        seq={2}
        phase="playing"
        service={service}
        now={now}
      />,
    );
    expect(matches).toEqual([0, 1]);
    expect(played).toContain('match_1');
    expect(played).toContain('gold');
    expect(played).toContain('unlock');
  });

  test('vittoria emette win e aptica di successo', async () => {
    const { service, played, haptics } = createMockService();
    const { rerender } = await render(<Harness feedback={null} seq={0} phase="playing" service={service} />);

    await rerender(<Harness feedback={null} seq={1} phase="won" service={service} />);
    expect(played).toContain('win');
    expect(haptics).toContain('success');
  });

  test('diradamento della nebbia suona fog', async () => {
    const { service, played } = createMockService();
    const { rerender } = await render(<Harness feedback={null} seq={0} phase="playing" service={service} revealingCount={0} />);

    await rerender(<Harness feedback={null} seq={1} phase="playing" service={service} revealingCount={2} />);
    expect(played).toContain('fog');
  });
});

describe('preferenze di suono e vibrazione', () => {
  afterEach(() => setSoundService(null));

  // Come `GameScreen`: nessuna preferenza passata, il servizio è quello dell'app
  function GameProbe() {
    useGameAudio({ feedback: null, seq: 0, phase: 'playing' });
    return null;
  }
  function Shell({ inGame }: { inGame: boolean }) {
    return inGame ? <GameProbe /> : null;
  }

  /** Le impostazioni salvate si caricano, poi si apre la partita. */
  async function openGame(saved: Partial<Settings>) {
    const fake = createMockService();
    setSoundService(fake.service);
    const store = createMemorySettingsStore({ ...DEFAULT_SETTINGS, ...saved });
    const { rerender } = await render(
      <SettingsProvider store={store}>
        <Shell inGame={false} />
      </SettingsProvider>,
    );
    await act(async () => {});
    expect([fake.service.isSoundEnabled(), fake.service.isHapticsEnabled()]).toEqual([saved.sound ?? true, saved.vibration ?? true]);
    await rerender(
      <SettingsProvider store={store}>
        <Shell inGame />
      </SettingsProvider>,
    );
    return fake;
  }

  test('suono e vibrazione spenti nelle Impostazioni restano spenti quando si apre la partita', async () => {
    const fake = await openGame({ sound: false, vibration: false });
    expect(fake.service.isSoundEnabled()).toBe(false);
    expect(fake.service.isHapticsEnabled()).toBe(false);
  });

  test('se è spento solo il suono, la vibrazione resta accesa e il suono spento', async () => {
    const fake = await openGame({ sound: false });
    expect([fake.service.isSoundEnabled(), fake.service.isHapticsEnabled()]).toEqual([false, true]);
  });

  test('se è spenta solo la vibrazione, il suono resta acceso e la vibrazione spenta', async () => {
    const fake = await openGame({ vibration: false });
    expect([fake.service.isSoundEnabled(), fake.service.isHapticsEnabled()]).toEqual([true, false]);
  });

  test('accesi restano accesi', async () => {
    const fake = await openGame({});
    expect([fake.service.isSoundEnabled(), fake.service.isHapticsEnabled()]).toEqual([true, true]);
  });

  test('chi passa le preferenze a mano le applica ancora', async () => {
    const fake = createMockService();
    await render(<Harness feedback={null} seq={0} phase="playing" service={fake.service} soundEnabled={false} hapticsEnabled={false} />);
    expect([fake.service.isSoundEnabled(), fake.service.isHapticsEnabled()]).toEqual([false, false]);
  });
});
