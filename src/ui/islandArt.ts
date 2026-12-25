import type { ImageSourcePropType } from 'react-native';

/**
 * Asset pittorici della schermata Mappa (`assets/map/`).
 * Le isole sono PNG scontornati 512×512 su sfondo trasparente; le isole generate (8+) riusano ciclicamente quelle tematiche.
 */
export const MAP_ASSETS = {
  seaBg: require('../../assets/map/sea-bg.webp') as ImageSourcePropType,
  cloudWide: require('../../assets/map/cloud-wide.png') as ImageSourcePropType,
  cloudPuff: require('../../assets/map/cloud-puff.png') as ImageSourcePropType,
  ribbon: require('../../assets/map/ribbon.png') as ImageSourcePropType,
  lockGold: require('../../assets/map/lock-gold.png') as ImageSourcePropType,
  locket: require('../../assets/map/empty-locket.png') as ImageSourcePropType,
} as const;

const ISLAND_IMAGES: Readonly<Record<string, ImageSourcePropType>> = {
  prologue: require('../../assets/map/island-prologue.png') as ImageSourcePropType,
  animals: require('../../assets/map/island-animals.png') as ImageSourcePropType,
  sweets: require('../../assets/map/island-sweets.png') as ImageSourcePropType,
  art: require('../../assets/map/island-art.png') as ImageSourcePropType,
  science: require('../../assets/map/island-science.png') as ImageSourcePropType,
  sea: require('../../assets/map/island-sea.png') as ImageSourcePropType,
  flowers: require('../../assets/map/island-flowers.png') as ImageSourcePropType,
  tris: require('../../assets/map/island-tris.png') as ImageSourcePropType,
};

const CYCLIC_ART: readonly ImageSourcePropType[] = [
  ISLAND_IMAGES.animals,
  ISLAND_IMAGES.sweets,
  ISLAND_IMAGES.art,
  ISLAND_IMAGES.science,
  ISLAND_IMAGES.sea,
  ISLAND_IMAGES.flowers,
];

/** Colore base del mare smeraldo (sotto `sea-bg.png`). */
export const MAP_SEA_COLOR = '#114436';

/** Restituisce l'illustrazione dell'isola; per le isole generate (`index >= 7`) ruota tra i temi. */
export function islandArtFor(id: string, index: number): ImageSourcePropType {
  return ISLAND_IMAGES[id] ?? CYCLIC_ART[Math.abs(index) % CYCLIC_ART.length];
}
