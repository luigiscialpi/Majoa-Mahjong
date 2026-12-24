import { HINT_RING } from './puzzleLayout';

/** Le misure e i colori di Smista i barattoli: compattati per stare sempre in 2 righe senza scorrere anche su schermi da 360–384 dp. */
export const JARS_ROW = { gap: 8, maxWidth: 380 } as const;
/** Barattolo 58 × 184 (5 per riga su 384 dp), margine 4, bordo 3, 2 tra un animale e l'altro; si riempiono dal basso. */
export const JAR = { width: 58, height: 184, pad: 4, border: 3, gap: 2, topRadius: 12, bottomRadius: 22, lift: 10 } as const;
export const JAR_COLORS = { fill: 'rgba(255,255,255,0.18)', border: 'rgba(255,255,255,0.6)', selected: '#ffe27a' } as const;
/** Il disco con l'animale, alto 31 (5 dischi = 177 dp dentro 184 dp) e largo quanto il barattolo dentro margine e bordo. */
export const BALL = { height: 31 } as const;
/** `.jar.hintA`: l'anello dell'aiuto sta fuori dal barattolo, a 2 dal bordo (`outline-offset: 2px`). */
export const HINT_OUTSET = 2;
/** `.pbtn` di «Annulla»: 160 di larghezza, almeno 62 di altezza, raggio 14, testo di 14, ombra piena di 4 (quella dei bottoni). */
export const UNDO_BUTTON = { width: 160, height: 62, radius: 14, size: 14, shadow: 4 } as const;

/** La larghezza del disco: il barattolo meno bordi e margini. */
export const BALL_WIDTH = JAR.width - 2 * JAR.border - 2 * JAR.pad;

/** Di quanto l'anello dell'aiuto esce dal barattolo: scarto più spessore dell'anello. */
export const HINT_RING_OUTSET = HINT_OUTSET + HINT_RING.width;
