/** Il cartone delle carte d'album, come nell'originale: `.albcard` (raggio 14, margine 6 6 8, ombra di 4 dp), `.albcard.lock` e `.albpop`. */
export const ALBUM_CARD_RADIUS = 14;
export const ALBUM_CARD_SHADOW = 4;
export const ALBUM_PAD_TOP = 6;
export const ALBUM_PAD_SIDE = 6;
export const ALBUM_PAD_BOTTOM = 8;
/** La carta ancora da ottenere: cartone grigio-azzurro, con «???» nel colore del testo delle carte (`#3b2a14`). */
export const LOCKED_FROM = '#d8dde6';
export const LOCKED_TO = '#aeb6c4';
export const UNKNOWN_COLOR = '#3b2a14';
/** La finestra «Nuova carta» (`.albpop`): margine di 4 dentro il cartone e 6 sotto, per l'ombra (`#giftIcon:has(.albpop)`). */
export const POPUP_PAD = 4;
export const POPUP_MARGIN_BOTTOM = 6;

/** Lo spazio per il disegno dentro una carta d'album di `cardW × cardH`, tolto il margine. */
export function albumArtBox(cardW: number, cardH: number): { width: number; height: number } {
  return { width: cardW - 2 * ALBUM_PAD_SIDE, height: cardH - ALBUM_PAD_TOP - ALBUM_PAD_BOTTOM };
}
