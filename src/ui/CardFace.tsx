import { Image } from 'react-native';
import type { SkSVG } from '@shopify/react-native-skia';
import type { MascotId } from '../domain/mascot';
import { cardArt } from '../infrastructure/content/albumCards';
import type { Palette } from '../infrastructure/content/legacyThemes';
import { useMascotUri } from './mascots';
import { MiniTile } from './miniTiles';

/** La mascotte di una carta, nel riquadro della carta. */
function MascotArt({ id, width, height, testID }: { id: MascotId; width: number; height: number; testID?: string }) {
  const uri = useMascotUri(id);
  return uri ? <Image source={{ uri }} style={{ width, height }} resizeMode="contain" testID={testID} /> : null;
}

export type CardFaceProps = {
  cardId: string;
  svgs: readonly (SkSVG | null)[] | null;
  palette: Palette;
  width: number;
  height: number;
  /** `testID` dell'immagine, se la carta è una mascotte. */
  mascotTestID?: string;
};

/**
 * Il disegno di una carta d'album (`cardArt`): il disegno dell'animale piatto, centrato nella carta come in Memory (la faccia con il
 * rilievo ha gli angoli molto più larghi di quelli della carta e il crema spunta ai lati), o una mascotte. Niente per un id sconosciuto.
 */
export function CardFace({ cardId, svgs, palette, width, height, mascotTestID }: CardFaceProps) {
  const art = cardArt(cardId);
  if (!art) return null;
  if ('design' in art) return <MiniTile slot={art.design} svgs={svgs ?? []} palette={palette} width={width} height={height} flat />;
  return <MascotArt id={art.mascot} width={width} height={height} testID={mascotTestID} />;
}
