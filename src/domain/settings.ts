import { isMascot, type Mascot } from './mascot';
import { PROFILES, type Profile } from './profile';

/** Palette sfondo (reference HTML riga 1363: BGP). */
export const BG_PALETTES = ['level', 'jade', 'ocean', 'cherry', 'sunset', 'violet', 'graphite', 'night', 'sand'] as const;
export type BgPalette = (typeof BG_PALETTES)[number];

/** Palette spessore tessere (reference HTML riga 1365: TLP). */
export const TILE_PALETTES = ['level', 'green', 'blue', 'pink', 'gold', 'violet', 'graphite', 'red', 'teal'] as const;
export type TilePalette = (typeof TILE_PALETTES)[number];

/**
 * Impostazioni dell'app (reference/majoa-originale/Majoa Mahjong.html, riga 1362: SDEF).
 * Modello puro del dominio, immutabile, senza effetti collaterali.
 */
export type Settings = {
  /** Mascotte scelta per la combo e le finestre ('collie', 'sheltie', 'siamshort', 'siamlong', 'none'). */
  mascot: Mascot;
  /** Effetti sonori attivi o mutati. */
  sound: boolean;
  /** Volume dei suoni (0..100). */
  volume: number;
  /** Vibrazione aptica attiva. */
  vibration: boolean;
  /** Effetti speciali: scintille, combo animate e tessere d'oro brillanti. */
  effects: boolean;
  /** Modalità comoda (senior): tessere più grandi, nessun limite di tempo, aiuti illimitati. */
  comfort: boolean;
  /** Difficoltà/profilo predefinito per le nuove partite. */
  defaultProfile: Profile;
  /**
   * Illumina le tessere libere uguali a quella selezionata, con una spunta, e scurisce le altre. Acceso di base (nell'originale
   * era spento: scelta del 18 novembre 2026) e indipendente dalla Modalità comoda.
   */
  highlightEqual: boolean;
  /** Aiuto automatico dopo 120 secondi di inattività. */
  autoHint: boolean;
  /** Testi e pulsanti ingranditi. */
  bigUi: boolean;
  /** Contrasto alto: tessere bianche e contorni marcati. */
  highContrast: boolean;
  /** Colori sicuri per il daltonismo (blu/arancio). */
  colorBlind: boolean;
  /** Senza pressione del tempo: cronometro nascosto e stelle slegate dal tempo. */
  noTimeLimit: boolean;
  /** Mostra la barra delle tessere selezionate in fondo. */
  selectedBar: boolean;
  /** Palette dello sfondo (feltro). 'level' = usa la tavolozza del livello. */
  bgPalette: BgPalette;
  /** Palette del bordo (spessore) delle tessere. 'level' = usa la tavolozza del livello. */
  tilePalette: TilePalette;
  /** Spiegazioni che l'utente ha scelto di non vedere più (la spunta «Non mostrare più»). */
  introsDismissed: readonly IntroId[];
  /** Modalità prova: apre tutti i livelli e le isole per testing. */
  testMode: boolean;
  /** Lingua scelta; `null` segue quella del dispositivo. */
  language: 'it' | 'en' | 'fr' | null;
};

/**
 * Le meccaniche che hanno una spiegazione prima del livello. Una per tipo di livello, non per numero: i numeri cambiano.
 * Per ora solo il Tris; la nebbia e le tessere nascoste hanno già i testi dell'originale.
 */
export const INTRO_IDS = ['tris'] as const;
export type IntroId = (typeof INTRO_IDS)[number];

/** La spiegazione si mostra, a meno che l'utente non abbia messo la spunta «Non mostrare più». */
export const isIntroDismissed = (settings: Pick<Settings, 'introsDismissed'>, id: IntroId): boolean => settings.introsDismissed.includes(id);

/** L'elenco con la spiegazione aggiunta (una sola volta). */
export const withIntroDismissed = (dismissed: readonly IntroId[], id: IntroId): readonly IntroId[] => (dismissed.includes(id) ? dismissed : [...dismissed, id]);

/** Valori predefiniti delle impostazioni (fedeli a SDEF dell'originale). */
export const DEFAULT_SETTINGS: Settings = {
  mascot: 'collie',
  sound: true,
  volume: 100,
  vibration: true,
  effects: true,
  comfort: false,
  defaultProfile: 'normal',
  highlightEqual: true,
  autoHint: false,
  bigUi: false,
  highContrast: false,
  colorBlind: false,
  noTimeLimit: false,
  selectedBar: false,
  bgPalette: 'level',
  tilePalette: 'level',
  introsDismissed: [],
  testMode: true,
  language: null,
};

/**
 * Valida un oggetto parziale o sconosciuto e restituisce impostazioni complete e sicure.
 * I valori assenti o fuori intervallo ripiegano sui predefiniti.
 */
export function validateSettings(input: unknown): Settings {
  if (!input || typeof input !== 'object') {
    return { ...DEFAULT_SETTINGS };
  }

  const raw = input as Record<string, unknown>;

  const mascot = isMascot(raw.mascot) ? raw.mascot : DEFAULT_SETTINGS.mascot;
  const sound = typeof raw.sound === 'boolean' ? raw.sound : DEFAULT_SETTINGS.sound;
  const rawVol = typeof raw.volume === 'number' ? raw.volume : Number(raw.volume);
  const volume = Number.isFinite(rawVol) ? Math.max(0, Math.min(100, Math.round(rawVol))) : DEFAULT_SETTINGS.volume;
  const vibration = typeof raw.vibration === 'boolean' ? raw.vibration : DEFAULT_SETTINGS.vibration;
  const effects = typeof raw.effects === 'boolean' ? raw.effects : DEFAULT_SETTINGS.effects;
  const comfort = typeof raw.comfort === 'boolean' ? raw.comfort : DEFAULT_SETTINGS.comfort;
  const defaultProfile = typeof raw.defaultProfile === 'string' && (PROFILES as readonly string[]).includes(raw.defaultProfile)
    ? (raw.defaultProfile as Profile)
    : DEFAULT_SETTINGS.defaultProfile;
  const highlightEqual = typeof raw.highlightEqual === 'boolean' ? raw.highlightEqual : DEFAULT_SETTINGS.highlightEqual;
  const autoHint = typeof raw.autoHint === 'boolean' ? raw.autoHint : DEFAULT_SETTINGS.autoHint;
  const bigUi = typeof raw.bigUi === 'boolean' ? raw.bigUi : DEFAULT_SETTINGS.bigUi;
  const highContrast = typeof raw.highContrast === 'boolean' ? raw.highContrast : DEFAULT_SETTINGS.highContrast;
  const colorBlind = typeof raw.colorBlind === 'boolean' ? raw.colorBlind : DEFAULT_SETTINGS.colorBlind;
  const noTimeLimit = typeof raw.noTimeLimit === 'boolean' ? raw.noTimeLimit : DEFAULT_SETTINGS.noTimeLimit;
  const selectedBar = typeof raw.selectedBar === 'boolean' ? raw.selectedBar : DEFAULT_SETTINGS.selectedBar;
  const bgPalette = (BG_PALETTES as readonly string[]).includes(raw.bgPalette as string)
    ? (raw.bgPalette as BgPalette)
    : DEFAULT_SETTINGS.bgPalette;
  const tilePalette = (TILE_PALETTES as readonly string[]).includes(raw.tilePalette as string)
    ? (raw.tilePalette as TilePalette)
    : DEFAULT_SETTINGS.tilePalette;
  // Solo spiegazioni note, una volta sola, nell'ordine di `INTRO_IDS`; qualunque altro valore si ignora
  const introsDismissed = Array.isArray(raw.introsDismissed) ? INTRO_IDS.filter((id) => (raw.introsDismissed as unknown[]).includes(id)) : DEFAULT_SETTINGS.introsDismissed;
  const testMode = typeof raw.testMode === 'boolean' ? raw.testMode : DEFAULT_SETTINGS.testMode;
  const language = raw.language === 'it' || raw.language === 'en' || raw.language === 'fr' ? raw.language : DEFAULT_SETTINGS.language;

  return {
    mascot,
    sound,
    volume,
    vibration,
    effects,
    comfort,
    defaultProfile,
    highlightEqual,
    autoHint,
    bigUi,
    highContrast,
    colorBlind,
    noTimeLimit,
    selectedBar,
    bgPalette,
    tilePalette,
    introsDismissed,
    testMode,
    language,
  };
}

/** Deserializza una stringa JSON in impostazioni sicure. Se la stringa è corrotta ripiega sui predefiniti. */
export function parseSettings(json: string | null | undefined): Settings {
  if (!json) return { ...DEFAULT_SETTINGS };
  try {
    const parsed = JSON.parse(json);
    return validateSettings(parsed);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/** Serializza le impostazioni in JSON. */
export function serializeSettings(settings: Settings): string {
  return JSON.stringify(settings);
}

/**
 * Calcola le impostazioni effettive applicate al gameplay.
 * Quando `comfort` è attivo:
 * - disabilita il cronometro (`noTimeLimit: true`);
 * - attiva testi e pulsanti ingranditi (`bigUi: true`);
 * - attiva l'aiuto automatico dopo inattività (`autoHint: true`);
 * - NON forza `highlightEqual` (resta opzione indipendente a discrezione dell'utente).
 */
export function effectiveSettings(settings: Settings): Settings {
  if (!settings.comfort) {
    return settings;
  }
  return {
    ...settings,
    noTimeLimit: true,
    bigUi: true,
    autoHint: true,
  };
}

export type Contrast = {
  /** Forme e contorni che non dipendono dal colore (tratteggio sulle bloccate, contorni bianchi): daltonismo o alto contrasto. */
  readonly signals: boolean;
  /** Alto contrasto: cambia anche i colori. */
  readonly high: boolean;
};

/**
 * Quali parti dell'accessibilità visiva sono attive. L'alto contrasto porta con sé i segnali del daltonismo
 * (`c.toggle('hc',!!S.hc); c.toggle('cb',!!(S.cb||S.hc))`, riga 3403 dell'originale). Non dipende dalla Modalità comoda.
 */
export function contrastOf(settings: Pick<Settings, 'colorBlind' | 'highContrast'>): Contrast {
  return { signals: settings.colorBlind || settings.highContrast, high: settings.highContrast };
}
