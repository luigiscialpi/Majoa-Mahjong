import { fireEvent, render, screen } from '@testing-library/react-native';
import * as reanimated from 'react-native-reanimated';
import { Marquee, MARQUEE_PASSES, MARQUEE_RETURN_MS, type MarqueeProps } from './Marquee';

afterEach(() => jest.restoreAllMocks());

const NAME = 'Siamese a pelo corto';

async function mount(width: number, props: Partial<MarqueeProps> = {}) {
  const timing = jest.spyOn(reanimated, 'withTiming');
  const repeat = jest.spyOn(reanimated, 'withRepeat');
  const view = await render(<Marquee {...props}>{NAME}</Marquee>);
  await fireEvent(screen.getByText(NAME), 'layout', { nativeEvent: { layout: { width: 84 } } });
  await fireEvent(screen.getByText(NAME), 'contentSizeChange', width, 20);
  return { view, timing, repeat };
}

test('se il testo ci sta non si muove niente', async () => {
  const { timing } = await mount(84);
  expect(timing).not.toHaveBeenCalled();
});

test('se non ci sta scorre di quanto avanza, a 30 dp al secondo, torna e dopo tre passaggi si ferma', async () => {
  const { timing, repeat } = await mount(114);
  expect(timing.mock.calls.map(([to, options]) => [to, options?.duration])).toEqual([
    [-30, 1000],
    [0, MARQUEE_RETURN_MS],
  ]);
  expect(repeat).toHaveBeenCalledWith(expect.anything(), MARQUEE_PASSES);
});

test('su uno schermo non in vista sta fermo, e riparte quando ci si torna', async () => {
  const { view, timing } = await mount(114, { active: false });
  expect(timing).not.toHaveBeenCalled();
  await view.rerender(<Marquee active>{NAME}</Marquee>);
  expect(timing).toHaveBeenCalled();
});

test('con «riduci animazioni» il testo sta fermo, su due righe', async () => {
  jest.spyOn(reanimated, 'useReducedMotion').mockReturnValue(true);
  const timing = jest.spyOn(reanimated, 'withTiming');
  await render(<Marquee>{NAME}</Marquee>);
  expect(screen.getByText(NAME).props.numberOfLines).toBe(2);
  expect(timing).not.toHaveBeenCalled();
});
