import { act, render } from '@testing-library/react-native';
import { MESSAGE_MS, useTimedMessage } from './useTimedMessage';

// `puzMsg(t, ms)` dell'originale: `ms||2800`
const fs: { readFileSync(file: string, encoding: string): string } = jest.requireActual('fs');
const html = fs.readFileSync('reference/majoa-originale/Majoa Mahjong.html', 'utf8');

const latest: { value: ReturnType<typeof useTimedMessage> | null } = { value: null };
function Harness() {
  latest.value = useTimedMessage();
  return null;
}
const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('la durata di prima è quella dell\'originale', () => {
  expect(MESSAGE_MS).toBe(Number(/function puzMsg\(t,ms\)\{.*ms\|\|(\d+)/.exec(html)![1]));
});

test('un messaggio sparisce dopo il suo tempo', async () => {
  await render(<Harness />);
  await act(async () => latest.value!.show('ciao', 1000));
  expect(latest.value!.message).toBe('ciao');
  await wait(999);
  expect(latest.value!.message).toBe('ciao');
  await wait(1);
  expect(latest.value!.message).toBeNull();
});

test('senza durata resta 2,8 s', async () => {
  await render(<Harness />);
  await act(async () => latest.value!.show('ciao'));
  await wait(MESSAGE_MS - 1);
  expect(latest.value!.message).toBe('ciao');
  await wait(1);
  expect(latest.value!.message).toBeNull();
});

test('uno nuovo sostituisce il vecchio e ne rimette il tempo', async () => {
  await render(<Harness />);
  await act(async () => latest.value!.show('uno', 1000));
  await wait(800);
  await act(async () => latest.value!.show('due', 1000));
  await wait(800);
  expect(latest.value!.message).toBe('due');
  await wait(200);
  expect(latest.value!.message).toBeNull();
});

test('clear lo toglie subito e il vecchio tempo non toglie quello nuovo', async () => {
  await render(<Harness />);
  await act(async () => latest.value!.show('uno', 1000));
  await act(async () => latest.value!.clear());
  expect(latest.value!.message).toBeNull();
  await act(async () => latest.value!.show('due', 2000));
  await wait(1500);
  expect(latest.value!.message).toBe('due');
});

test('smontato non lascia tempi in sospeso', async () => {
  const clear = jest.spyOn(globalThis, 'clearTimeout');
  const { unmount } = await render(<Harness />);
  await act(async () => latest.value!.show('ciao', 1000));
  const calls = clear.mock.calls.length;
  await unmount();
  expect(clear.mock.calls.length).toBeGreaterThan(calls);
  clear.mockRestore();
});
