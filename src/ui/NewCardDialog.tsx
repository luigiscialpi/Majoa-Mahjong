import { View } from 'react-native';
import { ALBUM_CARDS } from '../domain/album';
import { cardArt } from '../infrastructure/content/albumCards';
import { levelPalette } from '../infrastructure/content/legacyThemes';
import { locale, useTranslation } from '../infrastructure/i18n';
import { ALBUM_NAME, cardAlbum, cardCategoryTitle } from './albumView';
import { ALBUM_CARD_RADIUS, ALBUM_CARD_SHADOW, POPUP_MARGIN_BOTTOM, POPUP_PAD } from './albumCardStyle';
import { Cardboard } from './Cardboard';
import { CardFace } from './CardFace';
import { GiftDialog } from './GiftDialog';
import { useTileSvgs } from './svgs';

const CARD_W = 84;
const CARD_H = Math.round(CARD_W * (54 / 42));

export type NewCardDialogProps = {
  /** La carta guadagnata (id di `ALBUM_CARDS`). */
  cardId: string;
  onClose: () => void;
  testID?: string;
};

/**
 * «Nuova carta!»: la finestra regalo con la carta guadagnata al posto della mascotte, l'album (o la categoria, per «Animali»)
 * e il nome del disegno o della mascotte. Niente per una carta che non è di nessun album.
 */
export function NewCardDialog({ cardId, onClose, testID }: NewCardDialogProps) {
  const { t, lang } = useTranslation();
  const svgs = useTileSvgs();
  const album = cardAlbum(cardId);
  const art = cardArt(cardId);
  if (!album || !art || !ALBUM_CARDS[album].includes(cardId)) return null;
  const name = 'design' in art ? locale(lang).tn[art.design] : t(`mc_${art.mascot}`);
  const place = album === 'animals' ? t(cardCategoryTitle(cardId) ?? ALBUM_NAME.animals) : t(ALBUM_NAME[album]);
  return (
    <GiftDialog
      title={t('albNew')}
      body={`${place}\n${name}`}
      art={
        <View style={{ marginBottom: POPUP_MARGIN_BOTTOM }} testID="new-card-frame">
          <Cardboard width={CARD_W + 2 * POPUP_PAD} height={CARD_H + 2 * POPUP_PAD} radius={ALBUM_CARD_RADIUS} shadow={ALBUM_CARD_SHADOW}>
            <View style={{ padding: POPUP_PAD }} testID="new-card-art">
              <CardFace cardId={cardId} svgs={svgs} palette={levelPalette(1)} width={CARD_W} height={CARD_H} mascotTestID="new-card-mascot" />
            </View>
          </Cardboard>
        </View>
      }
      onClose={onClose}
      testID={testID}
    />
  );
}
