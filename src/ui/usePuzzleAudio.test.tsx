import { act, render } from '@testing-library/react-native';
import { createFakeSoundService } from '../infrastructure/audio/fakeSoundService';
import { PUZZLE_MATCH_STEP, createPuzzleAudio, usePuzzleAudio, type PuzzleAudio } from './usePuzzleAudio';
import type { PuzzlePhase } from './usePuzzleSession';

const latest: { audio: PuzzleAudio | null } = { audio: null };

function Harness({ phase, service }: { phase: PuzzlePhase; service: ReturnType<typeof createFakeSoundService>['service'] }) {
  latest.audio = usePuzzleAudio(phase, service);
  return null;
}

describe('start', () => {
  test('suona una volta sola, quando la partita parte', async () => {
    const fake = createFakeSoundService();
    const { rerender } = await render(<Harness phase="starting" service={fake.service} />);
    expect(fake.played).toEqual([]);
    await rerender(<Harness phase="playing" service={fake.service} />);
    expect(fake.played).toEqual(['start']);
    await rerender(<Harness phase="playing" service={fake.service} />);
    expect(fake.played).toEqual(['start']);
  });

  test.each(['no-coins', 'failed'] as const)('non suona se la partita non parte (%s)', async (phase) => {
    const fake = createFakeSoundService();
    await render(<Harness phase={phase} service={fake.service} />);
    expect(fake.played).toEqual([]);
  });

  test('non vibra', async () => {
    const fake = createFakeSoundService();
    await render(<Harness phase="playing" service={fake.service} />);
    expect(fake.haptics).toEqual([]);
  });
});

describe('suoni e vibrazioni', () => {
  async function setup() {
    const fake = createFakeSoundService();
    await render(<Harness phase="starting" service={fake.service} />);
    return fake;
  }

  test('select: «select» e vibrazione leggera', async () => {
    const fake = await setup();
    await act(async () => latest.audio!.select());
    expect(fake.played).toEqual(['select']);
    expect(fake.haptics).toEqual(['light']);
  });

  test('select(false): solo il suono', async () => {
    const fake = await setup();
    await act(async () => latest.audio!.select(false));
    expect(fake.played).toEqual(['select']);
    expect(fake.haptics).toEqual([]);
  });

  test('match: il secondo tono della combo (match_1) e vibrazione leggera', async () => {
    const fake = await setup();
    await act(async () => latest.audio!.match());
    expect(PUZZLE_MATCH_STEP).toBe(1);
    expect(fake.matches).toEqual([1]);
    expect(fake.played).toEqual(['match_1']);
    expect(fake.haptics).toEqual(['light']);
  });

  test('blocked: «blocked» e vibrazione di avvertimento', async () => {
    const fake = await setup();
    await act(async () => latest.audio!.blocked());
    expect(fake.played).toEqual(['blocked']);
    expect(fake.haptics).toEqual(['warning']);
  });

  test('undo: «undo» e vibrazione leggera', async () => {
    const fake = await setup();
    await act(async () => latest.audio!.undo());
    expect(fake.played).toEqual(['undo']);
    expect(fake.haptics).toEqual(['light']);
  });

  test('le funzioni restano le stesse a ogni disegno, con lo stesso servizio', async () => {
    const fake = createFakeSoundService();
    const { rerender } = await render(<Harness phase="starting" service={fake.service} />);
    const first = latest.audio;
    await rerender(<Harness phase="playing" service={fake.service} />);
    expect(latest.audio).toBe(first);
  });
});

describe('createPuzzleAudio', () => {
  test('senza hook: select, match e blocked fanno gli stessi suoni e le stesse vibrazioni', () => {
    const fake = createFakeSoundService();
    const audio = createPuzzleAudio(fake.service);
    audio.select();
    audio.select(false);
    audio.match();
    audio.blocked();
    expect(fake.played).toEqual(['select', 'select', 'match_1', 'blocked']);
    expect(fake.matches).toEqual([1]);
    expect(fake.haptics).toEqual(['light', 'light', 'warning']);
  });

  test('non suona niente finché non si chiama una funzione', () => {
    const fake = createFakeSoundService();
    createPuzzleAudio(fake.service);
    expect(fake.played).toEqual([]);
    expect(fake.haptics).toEqual([]);
  });
});
