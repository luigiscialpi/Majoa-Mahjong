import { render, screen } from '@testing-library/react-native';
import type { Palette } from '../infrastructure/content/legacyThemes';
import { cardArt } from '../infrastructure/content/albumCards';
import { CardFace } from './CardFace';
import { MiniTile } from './miniTiles';

// La miniatura si disegna con Skia: si controlla cosa riceve
jest.mock('./miniTiles', () => ({ MiniTile: jest.fn(() => null) }));
jest.mock('./mascots', () => ({ useMascotUri: () => 'data:image/png;base64,AAAA' }));
const miniMock = MiniTile as unknown as jest.Mock<null, [Record<string, unknown>]>;

const palette = ['#111', '#222', '#333', '#444', '#555'] as unknown as Palette;
const svgs = [null, null] as const;

beforeEach(() => miniMock.mockClear());

describe('CardFace', () => {
  test('una carta di disegno è una miniatura piatta alla misura della carta', async () => {
    const art = cardArt('dogs0');
    expect(art).toHaveProperty('design');
    await render(<CardFace cardId="dogs0" svgs={svgs} palette={palette} width={125} height={160} />);
    expect(miniMock).toHaveBeenCalledTimes(1);
    expect(miniMock.mock.calls[0][0]).toMatchObject({ slot: (art as { design: number }).design, svgs, palette, width: 125, height: 160, flat: true });
  });

  test('senza i disegni caricati la miniatura riceve un elenco vuoto', async () => {
    await render(<CardFace cardId="dogs0" svgs={null} palette={palette} width={84} height={108} />);
    expect(miniMock.mock.calls[0][0]).toMatchObject({ svgs: [], flat: true });
  });

  test('una mascotte è un\'immagine che entra nella carta e non usa la miniatura', async () => {
    expect(cardArt('dogs5')).toHaveProperty('mascot');
    await render(<CardFace cardId="dogs5" svgs={svgs} palette={palette} width={125} height={160} mascotTestID="mascot" />);
    expect(miniMock).not.toHaveBeenCalled();
    const image = screen.getByTestId('mascot');
    expect(image.props.source).toEqual({ uri: 'data:image/png;base64,AAAA' });
    expect(image.props.resizeMode).toBe('contain');
    expect(image.props.style).toEqual({ width: 125, height: 160 });
  });

  test('un id sconosciuto non disegna niente', async () => {
    await render(<CardFace cardId="non-esiste" svgs={svgs} palette={palette} width={125} height={160} />);
    expect(miniMock).not.toHaveBeenCalled();
    expect(screen.toJSON()).toBeNull();
  });
});
