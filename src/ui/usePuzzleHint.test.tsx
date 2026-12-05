import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { createFakeSoundService } from '../infrastructure/audio/fakeSoundService';
import { LanguageProvider } from '../infrastructure/i18n';
import { usePuzzleAudio } from './usePuzzleAudio';
import { usePuzzleHint } from './usePuzzleHint';

const latest: { report: ((message: string | null, hintsUsed: number) => void) | null } = { report: null };

function Harness({ service }: { service: ReturnType<typeof createFakeSoundService>['service'] }) {
  const audio = usePuzzleAudio('starting', service);
  const { note, report } = usePuzzleHint(audio);
  latest.report = report;
  return <Text testID="note">{note ?? '—'}</Text>;
}

async function setup() {
  const fake = createFakeSoundService();
  await render(
    <LanguageProvider initial="it">
      <Harness service={fake.service} />
    </LanguageProvider>,
  );
  return fake;
}
const note = () => screen.getByTestId('note').props.children;

describe('usePuzzleHint', () => {
  test('un aiuto dato: il suo messaggio, «select» e vibrazione leggera', async () => {
    const fake = await setup();
    await act(async () => latest.report!('Tolta una risposta', 0));
    expect(note()).toBe('Tolta una risposta');
    expect(fake.played).toEqual(['select']);
    expect(fake.haptics).toEqual(['light']);
  });

  test('un aiuto dato anche come terzo: sono tre e basta', async () => {
    const fake = await setup();
    await act(async () => latest.report!('Terzo aiuto', 2));
    expect(note()).toBe('Terzo aiuto');
    expect(fake.played).toEqual(['select']);
  });

  test('niente aiuto e ormai tre usati: «Non ci sono più aiuti» e «blocked» con la vibrazione di avvertimento', async () => {
    const fake = await setup();
    await act(async () => latest.report!(null, 3));
    expect(note()).toBe('Non ci sono più aiuti per questo rompicapo');
    expect(fake.played).toEqual(['blocked']);
    expect(fake.haptics).toEqual(['warning']);
  });

  test('niente aiuto ma ne restano: nessun messaggio e nessun suono', async () => {
    const fake = await setup();
    await act(async () => latest.report!(null, 2));
    expect(note()).toBe('—');
    expect(fake.played).toEqual([]);
    expect(fake.haptics).toEqual([]);
  });

  test('il messaggio resta fino al prossimo', async () => {
    await setup();
    await act(async () => latest.report!('Primo', 0));
    await act(async () => latest.report!(null, 1));
    expect(note()).toBe('Primo');
  });
});
