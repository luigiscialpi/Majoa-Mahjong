import { HINT_RING } from './puzzleLayout';

/** Le misure e i colori di Smista i barattoli, come nell'originale: `.jars`, `.jar`, `.jar.sel`, `.jar i`, `.jar.hintA`, `.pbtn` e le righe di `buildJars`. */
export const JARS_ROW = { gap: 10, maxWidth: 380 } as const;
/** `.jar`: 66 × 216, margine 5, bordo di 3, 2 tra un animale e l'altro; i barattoli si riempiono dal basso. */
export const JAR = { width: 66, height: 216, pad: 5, border: 3, gap: 2, topRadius: 12, bottomRadius: 24, lift: 10 } as const;
export const JAR_COLORS = { fill: 'rgba(255,255,255,0.18)', border: 'rgba(255,255,255,0.6)', selected: '#ffe27a' } as const;
/** `.jar i`: il disco con l'animale, alto 36 e largo quanto il barattolo dentro margine e bordo; ellisse (`border-radius: 50%`). */
export const BALL = { height: 36 } as const;
/** `.jar.hintA`: l'anello dell'aiuto sta fuori dal barattolo, a 2 dal bordo (`outline-offset: 2px`). */
export const HINT_OUTSET = 2;
/** `.pbtn` di «Annulla»: 160 di larghezza, almeno 62 di altezza, raggio 14, testo di 14, ombra piena di 4 (quella dei bottoni). */
export const UNDO_BUTTON = { width: 160, height: 62, radius: 14, size: 14, shadow: 4 } as const;

/** La larghezza del disco: il barattolo meno bordi e margini. */
export const BALL_WIDTH = JAR.width - 2 * JAR.border - 2 * JAR.pad;

/** Di quanto l'anello dell'aiuto esce dal barattolo: scarto più spessore dell'anello. */
export const HINT_RING_OUTSET = HINT_OUTSET + HINT_RING.width;
