import { act } from 'react';
import { Pressable, Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { useTimedFlag } from './useTimedFlag';

function Probe({ ms }: { ms: number }) {
  const [on, flash] = useTimedFlag(ms);
  return (
    <Pressable onPress={flash} testID="flash">
      <Text testID="on">{String(on)}</Text>
    </Pressable>
  );
}
const on = () => screen.getByTestId('on').props.children;
const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const flash = () => fireEvent.press(screen.getByTestId('flash'));

// L'ambiente di test ha timer suoi: si guardano quelli creati e annullati con la durata dell'hook (un numero fuori dal comune)
const MS = 4321;
let setSpy: jest.SpyInstance;
let clearSpy: jest.SpyInstance;
/** Gli identificatori dei timer creati con la durata dell'hook, nell'ordine. */
const ids = () => setSpy.mock.calls.flatMap((call, i) => (call[1] === MS ? [setSpy.mock.results[i].value] : []));

beforeEach(() => {
  jest.useFakeTimers();
  setSpy = jest.spyOn(globalThis, 'setTimeout');
  clearSpy = jest.spyOn(globalThis, 'clearTimeout');
});
afterEach(() => {
  setSpy.mockRestore();
  clearSpy.mockRestore();
  jest.useRealTimers();
});

describe('useTimedFlag', () => {
  test('all\'inizio è spenta e non ha creato nessun timer', async () => {
    await render(<Probe ms={MS} />);
    expect(on()).toBe('false');
    expect(ids()).toHaveLength(0);
  });

  test('flash() la accende e dopo ms millisecondi si spegne da sola', async () => {
    await render(<Probe ms={MS} />);
    await flash();
    expect(on()).toBe('true');
    expect(ids()).toHaveLength(1);
    await wait(MS - 1);
    expect(on()).toBe('true');
    await wait(1);
    expect(on()).toBe('false');
  });

  test('un altro flash rimette a ms il tempo, contando dall\'ultimo, e annulla il timer di prima', async () => {
    await render(<Probe ms={MS} />);
    await flash();
    await wait(2000);
    await flash();
    const [first, second] = ids();
    expect(clearSpy).toHaveBeenCalledWith(first);
    expect(clearSpy).not.toHaveBeenCalledWith(second);
    await wait(MS - 1);
    expect(on()).toBe('true');
    await wait(1);
    expect(on()).toBe('false');
  });

  test('i flash di fila annullano ognuno il timer precedente: ne resta uno solo', async () => {
    await render(<Probe ms={MS} />);
    for (let n = 0; n < 4; n++) await flash();
    const all = ids();
    expect(all).toHaveLength(4);
    for (const id of all.slice(0, 3)) expect(clearSpy).toHaveBeenCalledWith(id);
    expect(clearSpy).not.toHaveBeenCalledWith(all[3]);
  });

  test('uscendo mentre è accesa il timer si annulla', async () => {
    const view = await render(<Probe ms={MS} />);
    await flash();
    const [id] = ids();
    expect(clearSpy).not.toHaveBeenCalledWith(id);
    await view.unmount();
    expect(clearSpy).toHaveBeenCalledWith(id);
  });

  test('uscendo da spenta non ci sono timer da annullare', async () => {
    const view = await render(<Probe ms={MS} />);
    await view.unmount();
    expect(ids()).toHaveLength(0);
  });

  test('uscendo dopo che si è spenta non annulla un timer già scaduto di nuovo con quello vecchio', async () => {
    const view = await render(<Probe ms={MS} />);
    await flash();
    await wait(MS);
    expect(on()).toBe('false');
    await view.unmount();
    expect(ids()).toHaveLength(1);
  });

  test('la durata nuova vale dal flash dopo', async () => {
    const { rerender } = await render(<Probe ms={9000} />);
    await rerender(<Probe ms={MS} />);
    await flash();
    await wait(MS - 1);
    expect(on()).toBe('true');
    await wait(1);
    expect(on()).toBe('false');
  });
});
