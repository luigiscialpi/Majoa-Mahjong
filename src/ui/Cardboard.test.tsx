import { StyleSheet, Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import type { ReactTestRendererJSON } from 'react-test-renderer';
import { CARDBOARD } from './cardboardStyle';
import { Cardboard } from './Cardboard';
import { useCardboardUri } from './cardboardImage';

// L'immagine si disegna con Skia: qui si decide quando è pronta
jest.mock('./cardboardImage', () => ({ useCardboardUri: jest.fn(() => null) }));
const uriMock = useCardboardUri as jest.Mock<string | null, [unknown]>;

const flat = (node: ReactTestRendererJSON) => StyleSheet.flatten(node.props.style) as Record<string, unknown>;
const tree = () => {
  const root = screen.toJSON() as ReactTestRendererJSON;
  return { root, children: (root.children ?? []) as ReactTestRendererJSON[] };
};

beforeEach(() => {
  uriMock.mockReset();
  uriMock.mockReturnValue(null);
});

describe('Cardboard', () => {
  test('chiede il fondo con la misura, il raggio, i colori e l\'angolo del cartone', async () => {
    await render(<Cardboard width={164} height={170} radius={14} />);
    expect(uriMock).toHaveBeenCalledWith({ width: 164, height: 170, radius: 14, from: CARDBOARD.from, to: CARDBOARD.to, angle: 145 }, true);
  });

  test('i colori si possono cambiare', async () => {
    await render(<Cardboard width={10} height={10} radius={2} from="#111111" to="#222222" />);
    expect(uriMock).toHaveBeenCalledWith(expect.objectContaining({ from: '#111111', to: '#222222', angle: 145 }), true);
  });

  test('con lo stesso colore all\'inizio e alla fine non si disegna nessun gradiente e il fondo è quel colore', async () => {
    await render(<Cardboard width={10} height={10} radius={2} from="#fff7dd" to="#fff7dd" />);
    expect(uriMock).toHaveBeenCalledWith(expect.objectContaining({ from: '#fff7dd', to: '#fff7dd' }), false);
    expect(flat(tree().children[0])).toMatchObject({ backgroundColor: '#fff7dd' });
  });

  test('il riquadro ha la sua misura e sotto c\'è solo il contenuto, ritagliato negli angoli, con il bordo esplicito', async () => {
    await render(<Cardboard width={164} height={170} radius={14}><Text>dentro</Text></Cardboard>);
    const { root, children } = tree();
    expect(flat(root)).toMatchObject({ width: 164, height: 170 });
    expect(children).toHaveLength(1);
    expect(flat(children[0])).toMatchObject({ width: 164, height: 170, borderRadius: 14, borderWidth: 0, overflow: 'hidden', backgroundColor: CARDBOARD.from });
    expect(screen.getByText('dentro')).toBeTruthy();
  });

  test('il fondo è il primo colore finché l\'immagine non è pronta, anche con un colore diverso', async () => {
    await render(<Cardboard width={10} height={10} radius={2} from="#123456" />);
    expect(flat(tree().children[0])).toMatchObject({ backgroundColor: '#123456' });
    expect(tree().children[0].children ?? []).toHaveLength(0); // né immagine né altro dentro
  });

  test('con l\'ombra c\'è una vista dietro, spostata in basso, con lo stesso raggio e il colore dell\'originale', async () => {
    await render(<Cardboard width={164} height={170} radius={14} shadow={4}><Text>x</Text></Cardboard>);
    const { children } = tree();
    expect(children).toHaveLength(2);
    expect(flat(children[0])).toEqual({ position: 'absolute', left: 0, top: 4, width: 164, height: 170, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.35)' });
    expect(children[0].props.pointerEvents).toBe('none');
    expect(flat(children[1])).toMatchObject({ overflow: 'hidden' });
  });

  test('il colore dell\'ombra si può cambiare', async () => {
    await render(<Cardboard width={60} height={50} radius={12} shadow={4} shadowColor="#b49a5e" />);
    expect(flat(tree().children[0])).toMatchObject({ top: 4, backgroundColor: '#b49a5e' });
  });

  test('senza ombra, o con 0, la vista dell\'ombra non c\'è', async () => {
    const { rerender } = await render(<Cardboard width={10} height={10} radius={2} />);
    expect(tree().children).toHaveLength(1);
    await rerender(<Cardboard width={10} height={10} radius={2} shadow={0} />);
    expect(tree().children).toHaveLength(1);
  });

  test('l\'ombra non cambia la misura del riquadro', async () => {
    await render(<Cardboard width={164} height={170} radius={14} shadow={6} />);
    expect(flat(tree().root)).toMatchObject({ width: 164, height: 170 });
  });

  test('quando l\'immagine è pronta compare sotto il contenuto e riempie il riquadro', async () => {
    uriMock.mockReturnValue('data:image/png;base64,AAAA');
    await render(<Cardboard width={164} height={170} radius={14}><Text>sopra</Text></Cardboard>);
    const inner = tree().children[0];
    const [picture, content] = inner.children as ReactTestRendererJSON[];
    expect(picture.props.source).toEqual({ uri: 'data:image/png;base64,AAAA' });
    expect(flat(picture)).toMatchObject({ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 });
    expect(content.children).toEqual(['sopra']);
  });

  test('lo stile passato vale per tutto il riquadro, ombra compresa', async () => {
    await render(<Cardboard width={10} height={10} radius={2} shadow={4} style={{ opacity: 0.22 }} testID="cartone" />);
    expect(flat(tree().root)).toMatchObject({ width: 10, height: 10, opacity: 0.22 });
    expect(screen.getByTestId('cartone')).toBeTruthy();
  });

  test('se l\'immagine non si decodifica lo segnala nel log con il motivo', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    uriMock.mockReturnValue('data:image/png;base64,AAAA');
    await render(<Cardboard width={10} height={10} radius={2} />);
    const picture = (tree().children[0].children as ReactTestRendererJSON[])[0];
    (picture.props.onError as (event: unknown) => void)({ nativeEvent: { error: 'decode' } });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('[cardboard] immagine non decodificata: decode'));
    warn.mockRestore();
  });
});
