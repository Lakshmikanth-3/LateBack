/** The order rules from PRD section 8, as pure functions. No clock, database or network in here. */
export const PIECES = 20;
export const CUTOFF_MINUTES = 60;
export const ANSWER_MINUTES = 5;

/** Only complete minutes count, so 12 min 40 s late is 12. */
export function lateMinutes(promisedAt: number, at: number, minuteMs: number): number {
  return Math.max(0, Math.floor((at - promisedAt) / minuteMs));
}

export function piecesToReturn(promisedAt: number, at: number, minuteMs: number): number {
  return Math.min(PIECES, lateMinutes(promisedAt, at, minuteMs));
}

export type Clock = {
  promisedAt: number;
  cutoffAt: number;
  minuteMs: number;
  claimAt: number | null;
  answerBy: number | null;
};

export type Verdict =
  | { kind: 'running'; late: boolean; pieces: number }
  | { kind: 'paused'; pieces: number }
  | { kind: 'delivered'; arrivalAt: number } // nobody answered the rider's claim
  | { kind: 'cutoff' };

/** What should be true at `now`, worked out from saved times only, so a restart catches up by itself. */
export function judge(clock: Clock, now: number): Verdict {
  if (clock.claimAt !== null && clock.answerBy !== null) {
    if (now >= clock.answerBy) return { kind: 'delivered', arrivalAt: clock.claimAt };
    return { kind: 'paused', pieces: piecesToReturn(clock.promisedAt, clock.claimAt, clock.minuteMs) };
  }
  if (now > clock.cutoffAt) return { kind: 'cutoff' };
  return { kind: 'running', late: now > clock.promisedAt, pieces: piecesToReturn(clock.promisedAt, now, clock.minuteMs) };
}
