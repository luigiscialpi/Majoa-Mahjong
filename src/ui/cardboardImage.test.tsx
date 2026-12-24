import { act } from 'react';
import { PixelRatio, Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import type * as SkiaModule from '@shopify/react-native-skia';
import { gradientPoints } from './cardboardStyle';
import type { CardboardSpec } from './cardboardImage';

type Skia = typeof SkiaModule;
type DrawnElement = { props: { transform: unknown; children: { props: Record<string, unknown>; type: unknown } } };
const image = (base64: string) => ({ encodeToBase64: jest.fn(() => base64) });
const spec: CardboardSpec = { width: 164, height: 164, radius: 14, from: '#fffdf3', to: '#eadcb4', angle: 145 };

afterEach(() => jest.restoreAllMocks());

/** Una copia nuova del modulo, con la sua cache e la sua finta di Skia: ogni prova parte da zero. */
function fresh() {
  let mod!: typeof import('./cardboardImage');
  let skia!: Skia;
  jest.isolateModules(() => {
    skia = require('@shopify/react-native-skia') as Skia; // eslint-disable-line @typescript-eslint/no-require-imports
    mod = require('./cardboardImage') as typeof import('./cardboardImage'); // eslint-disable-line @typescript-eslint/no-require-imports
  });
  return { ...mod, skia };
}

describe('loadCardboardUri', () => {
  test('disegna un rettangolo arrotondato con il gradiente, alla risoluzione dello schermo, e dà un PNG in base64', async () => {
    const { loadCardboardUri, skia } = fresh();
    jest.spyOn(PixelRatio, 'get').mockReturnValue(2.5);
    const img = image('QUJD');
    const draw = jest.spyOn(skia, 'drawAsImage').mockResolvedValue(img as never);
    await expect(loadCardboardUri(spec)).resolves.toBe('data:image/png;base64,QUJD');
    expect(draw).toHaveBeenCalledTimes(1);
    const [node, size] = draw.mock.calls[0] as unknown as [DrawnElement, { width: number; height: number }];
    expect(size).toEqual({ width: 410, height: 410 }); // 164 × 2,5
    expect(node.props.transform).toEqual([{ scale: 2.5 }]);
    const rect = node.props.children;
    expect(rect.props).toMatchObject({ x: 0, y: 0, width: 164, height: 164, r: 14 });
    const gradient = (rect.props.children as { props: { start: { x: number; y: number }; end: { x: number; y: number }; colors: string[] } }).props;
    expect(gradient.colors).toEqual(['#fffdf3', '#eadcb4']);
    const { start, end } = gradientPoints(164, 164, 145);
    expect([gradient.start.x, gradient.start.y, gradient.end.x, gradient.end.y]).toEqual([start.x, start.y, end.x, end.y]);
    expect(img.encodeToBase64).toHaveBeenCalledWith(expect.anything(), 100);
  });

  test('misure frazionarie danno un\'immagine che copre il riquadro (arrotondata per eccesso)', async () => {
    const { loadCardboardUri, skia } = fresh();
    jest.spyOn(PixelRatio, 'get').mockReturnValue(3);
    const draw = jest.spyOn(skia, 'drawAsImage').mockResolvedValue(image('A') as never);
    await loadCardboardUri({ ...spec, width: 108.4, height: 342.67 });
    expect((draw.mock.calls[0] as unknown[])[1]).toEqual({ width: 326, height: 1029 });
  });

  test('la stessa misura e gli stessi colori si disegnano una volta sola', async () => {
    const { loadCardboardUri, skia } = fresh();
    const draw = jest.spyOn(skia, 'drawAsImage').mockResolvedValue(image('A') as never);
    await Promise.all([loadCardboardUri(spec), loadCardboardUri({ ...spec }), loadCardboardUri(spec)]);
    expect(draw).toHaveBeenCalledTimes(1);
  });

  test('differenze di meno di un centesimo di dp non fanno un\'immagine nuova', async () => {
    const { loadCardboardUri, skia } = fresh();
    const draw = jest.spyOn(skia, 'drawAsImage').mockResolvedValue(image('A') as never);
    await loadCardboardUri({ ...spec, width: 164.001 });
    await loadCardboardUri(spec);
    expect(draw).toHaveBeenCalledTimes(1);
  });

  test.each([
    ['larghezza', { width: 165 }],
    ['altezza', { height: 165 }],
    ['raggio', { radius: 16 }],
    ['primo colore', { from: '#ffffff' }],
    ['secondo colore', { to: '#000000' }],
    ['angolo', { angle: 90 }],
  ])('cambiando %s si disegna un\'immagine nuova', async (_name, change) => {
    const { loadCardboardUri, skia } = fresh();
    const draw = jest.spyOn(skia, 'drawAsImage').mockResolvedValue(image('A') as never);
    await loadCardboardUri(spec);
    await loadCardboardUri({ ...spec, ...change });
    expect(draw).toHaveBeenCalledTimes(2);
  });

  test('un disegno fallito si segnala nel log con il motivo e la richiesta dopo riprova', async () => {
    const { loadCardboardUri, skia } = fresh();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const draw = jest.spyOn(skia, 'drawAsImage').mockRejectedValueOnce(new Error('gpu')).mockResolvedValue(image('Rg==') as never);
    await expect(loadCardboardUri(spec)).resolves.toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('[cardboard] disegno fallito'));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('gpu'));
    await expect(loadCardboardUri(spec)).resolves.toBe('data:image/png;base64,Rg==');
    expect(draw).toHaveBeenCalledTimes(2);
  });

  test('se Skia non dà l\'immagine si segnala e la richiesta dopo riprova', async () => {
    const { loadCardboardUri, skia } = fresh();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const draw = jest.spyOn(skia, 'drawAsImage').mockResolvedValueOnce(null as never).mockResolvedValue(image('Rw==') as never);
    await expect(loadCardboardUri(spec)).resolves.toBeNull();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('drawAsImage non ha dato l\'immagine'));
    await expect(loadCardboardUri(spec)).resolves.toBe('data:image/png;base64,Rw==');
    expect(draw).toHaveBeenCalledTimes(2);
  });

  test('un disegno riuscito non produce avvisi', async () => {
    const { loadCardboardUri, skia } = fresh();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(skia, 'drawAsImage').mockResolvedValue(image('A') as never);
    await loadCardboardUri(spec);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('useCardboardUri', () => {
  // Qui il modulo è quello normale (una seconda copia avrebbe un altro React): ogni prova usa una misura diversa, per la cache
  const realSkia = require('@shopify/react-native-skia') as Skia; // eslint-disable-line @typescript-eslint/no-require-imports
  const { useCardboardUri } = require('./cardboardImage') as typeof import('./cardboardImage'); // eslint-disable-line @typescript-eslint/no-require-imports
  let width = 300;
  const nextSpec = (): CardboardSpec => ({ ...spec, width: ++width });

  function Probe({ value }: { value: CardboardSpec }) {
    return <Text testID="uri">{String(useCardboardUri(value))}</Text>;
  }
  const uri = () => screen.getByTestId('uri').props.children;
  const settle = () => act(async () => {});

  test('prima null, poi l\'immagine quando è pronta', async () => {
    let done!: (img: unknown) => void;
    jest.spyOn(realSkia, 'drawAsImage').mockReturnValue(new Promise((resolve) => (done = resolve)) as never);
    await render(<Probe value={nextSpec()} />);
    expect(uri()).toBe('null');
    await act(async () => done(image('UA==')));
    await settle();
    expect(uri()).toBe('data:image/png;base64,UA==');
  });

  test('cambiando misura non resta mai l\'immagine di quella di prima, nemmeno mentre la nuova si disegna', async () => {
    const pending: ((img: unknown) => void)[] = [];
    jest.spyOn(realSkia, 'drawAsImage').mockImplementation((() => new Promise((resolve) => pending.push(resolve))) as never);
    const first = nextSpec();
    const { rerender } = await render(<Probe value={first} />);
    await act(async () => pending[0](image('UHJpbWE=')));
    await settle();
    expect(uri()).toBe('data:image/png;base64,UHJpbWE=');
    await rerender(<Probe value={nextSpec()} />);
    expect(uri()).toBe('null');
    await act(async () => pending[1](image('U2Vjb25kYQ==')));
    await settle();
    expect(uri()).toBe('data:image/png;base64,U2Vjb25kYQ==');
  });

  test('con enabled falso non disegna niente e dà null, anche se la misura è già in cache', async () => {
    const draw = jest.spyOn(realSkia, 'drawAsImage').mockResolvedValue(image('Qw==') as never);
    const same = nextSpec();
    await render(<Probe value={same} />);
    await settle();
    expect(uri()).toBe('data:image/png;base64,Qw==');
    draw.mockClear();
    function Off() {
      return <Text testID="off">{String(useCardboardUri(nextSpec(), false))}</Text>;
    }
    await render(<Off />);
    await settle();
    expect(screen.getByTestId('off').props.children).toBe('null');
    expect(draw).not.toHaveBeenCalled();
  });

  test('se si spegne dopo aver caricato torna null, e riaccendendo torna l\'immagine', async () => {
    jest.spyOn(realSkia, 'drawAsImage').mockResolvedValue(image('UVE=') as never);
    const same = nextSpec();
    function Switch({ on }: { on: boolean }) {
      return <Text testID="sw">{String(useCardboardUri(same, on))}</Text>;
    }
    const { rerender } = await render(<Switch on />);
    await settle();
    expect(screen.getByTestId('sw').props.children).toBe('data:image/png;base64,UVE=');
    await rerender(<Switch on={false} />);
    expect(screen.getByTestId('sw').props.children).toBe('null');
    await rerender(<Switch on />);
    await settle();
    expect(screen.getByTestId('sw').props.children).toBe('data:image/png;base64,UVE=');
  });

  test('se l\'immagine della misura di prima arriva dopo quella nuova, resta quella nuova', async () => {
    const pending: ((img: unknown) => void)[] = [];
    jest.spyOn(realSkia, 'drawAsImage').mockImplementation((() => new Promise((resolve) => pending.push(resolve))) as never);
    const { rerender } = await render(<Probe value={nextSpec()} />);
    await rerender(<Probe value={nextSpec()} />);
    await act(async () => pending[1](image('TnVvdmE=')));
    await settle();
    expect(uri()).toBe('data:image/png;base64,TnVvdmE=');
    await act(async () => pending[0](image('VmVjY2hpYQ==')));
    await settle();
    expect(uri()).toBe('data:image/png;base64,TnVvdmE=');
  });

  test('se il disegno fallisce resta null senza far fallire il resto', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(realSkia, 'drawAsImage').mockRejectedValue(new Error('gpu'));
    await render(<Probe value={nextSpec()} />);
    await settle();
    expect(uri()).toBe('null');
  });
});
