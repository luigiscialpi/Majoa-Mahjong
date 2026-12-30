import type { GenError, Result } from '../domain/types';
import { hint, rescue, shuffle, startSession, tap, tick, undo, type Feedback, type Session, type StartInput } from './session';

// Round: una sessione con l'ultimo feedback, nella forma che serve a un reducer di React (`useReducer`).

export type Round = {
  readonly session: Session;
  /** Ultimo feedback e numero progressivo: cambia a ogni azione, così l'interfaccia reagisce anche a feedback uguali. */
  readonly feedback: Feedback | null;
  readonly seq: number;
};

export type RoundAction = { type: 'tap'; tile: number } | { type: 'hint' } | { type: 'undo' } | { type: 'shuffle' } | { type: 'rescue' } | { type: 'pressure'; noTimePressure: boolean } | { type: 'tick'; seconds?: number };

/** Round di una partita già avviata, per esempio ricostruita da un salvataggio. */
export function resumeRound(session: Session): Round {
  return { session, feedback: null, seq: 0 };
}

export function startRound(input: StartInput): Result<Round, GenError> {
  const started = startSession(input);
  if (!started.ok) return started;
  return { ok: true, value: resumeRound(started.value) };
}

export function reduceRound(round: Round, action: RoundAction): Round {
  // «Senza pressione del tempo» vale subito, anche sulla partita in corso (nell'originale `eff('nt')` si legge ogni volta)
  if (action.type === 'pressure') {
    const { session } = round;
    if (session.phase !== 'playing' || session.noTimePressure === action.noTimePressure) return round;
    return { ...round, session: { ...session, noTimePressure: action.noTimePressure } };
  }
  if (action.type === 'tick') {
    const next = tick(round.session, action.seconds ?? 1);
    return next === round.session ? round : { ...round, session: next }; // a partita finita il tempo non cambia nulla: stesso round, nessun render
  }
  const step =
    action.type === 'tap' ? tap(round.session, action.tile) : action.type === 'hint' ? hint(round.session) : action.type === 'undo' ? undo(round.session) : action.type === 'shuffle' ? shuffle(round.session) : rescue(round.session);
  return { session: step.session, feedback: step.feedback, seq: round.seq + 1 };
}
