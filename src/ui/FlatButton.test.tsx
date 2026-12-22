import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Cardboard } from './Cardboard';
import { FlatButton } from './FlatButton';
import { colors } from './theme/colors';

// Il disegno del cartone non gira nei test: si controlla cosa riceve
jest.mock('./Cardboard', () => {
  const React = require('react'); // eslint-disable-line @typescript-eslint/no-require-imports
  const { View } = require('react-native'); // eslint-disable-line @typescript-eslint/no-require-imports
  return { Cardboard: jest.fn(({ children }: { children?: unknown }) => React.createElement(View, null, children)) };
});
const cardboardMock = Cardboard as unknown as jest.Mock<unknown, [Record<string, unknown>]>;

beforeEach(() => cardboardMock.mockClear());

// I colori del `button` dell'originale
const fs: { readFileSync(file: string, encoding: string): string } = jest.requireActual('fs');
const html = fs.readFileSync('reference/majoa-originale/Majoa Mahjong.html', 'utf8');
const variable = (name: string) => new RegExp(`--${name}:(#[0-9a-f]{6})`).exec(html)![1];

const base = { width: 160, height: 62, radius: 14, shadow: 4, label: '↩️ Annulla', size: 14, accessibilityLabel: 'Annulla', testID: 'btn' };

test('è un cartone a tinta unita `--btn` con l\'ombra piena `--btn-shadow`, delle misure date', async () => {
  await render(<FlatButton {...base} onPress={jest.fn()} />);
  expect(cardboardMock.mock.calls[0][0]).toMatchObject({ width: 160, height: 62, radius: 14, shadow: 4, from: colors.btn, to: colors.btn, shadowColor: colors.btnShadow });
  expect([colors.btn, colors.btnShadow, colors.btnInk]).toEqual([variable('btn'), variable('btn-shadow'), variable('btn-ink')]);
});

test('il testo è marrone `--btn-ink` della grandezza data e il tocco lo chiama', async () => {
  const onPress = jest.fn();
  await render(<FlatButton {...base} onPress={onPress} />);
  expect(StyleSheet.flatten(screen.getByText('↩️ Annulla').props.style)).toMatchObject({ color: colors.btnInk, fontSize: 14 });
  await fireEvent.press(screen.getByTestId('btn'));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('è un pulsante con l\'etichetta per chi non vede il testo', async () => {
  await render(<FlatButton {...base} onPress={jest.fn()} />);
  expect(screen.getByTestId('btn').props.accessibilityRole).toBe('button');
  expect(screen.getByTestId('btn').props.accessibilityLabel).toBe('Annulla');
});

test('senza carattere il testo è in grassetto di sistema; con il carattere usa quello', async () => {
  const { rerender } = await render(<FlatButton {...base} onPress={jest.fn()} />);
  expect(StyleSheet.flatten(screen.getByText('↩️ Annulla').props.style)).toMatchObject({ fontWeight: '700' });
  expect(StyleSheet.flatten(screen.getByText('↩️ Annulla').props.style).fontFamily).toBeUndefined();
  await rerender(<FlatButton {...base} fontFamily="Nunito-Bold" onPress={jest.fn()} />);
  expect(StyleSheet.flatten(screen.getByText('↩️ Annulla').props.style)).toMatchObject({ fontFamily: 'Nunito-Bold' });
  expect(StyleSheet.flatten(screen.getByText('↩️ Annulla').props.style).fontWeight).toBeUndefined();
});

test('l\'area toccabile ha le misure e gli angoli del cartone, con `borderWidth` esplicito', async () => {
  await render(<FlatButton {...base} onPress={jest.fn()} />);
  expect(StyleSheet.flatten(screen.getByTestId('btn').props.style)).toMatchObject({ width: 160, height: 62, borderRadius: 14, borderWidth: 0, overflow: 'hidden' });
});
