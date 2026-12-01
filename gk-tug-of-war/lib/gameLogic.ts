import type { Question } from "@/lib/types";

export const TOTAL_QUESTIONS = 10;
export const ROPE_MIN = -3;
export const ROPE_MAX = 3;
export const QUESTION_TIME_SEC = 15;

export function pickRandomQuestions(count = TOTAL_QUESTIONS): Question[] {
  // Lazy import to keep this module usable outside React
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const all: Question[] = require("@/data/questions.json").questions;
  const pool = [...all];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

export type RopeDelta = -1 | 0 | 1;

export function computeRopeDelta(aCorrect: boolean, bCorrect: boolean): RopeDelta {
  if (aCorrect && !bCorrect) return 1;
  if (bCorrect && !aCorrect) return -1;
  return 0;
}

export function clampRope(pos: number): number {
  return Math.max(ROPE_MIN, Math.min(ROPE_MAX, pos));
}

export type Winner = "A" | "B" | "DRAW";

export function determineWinner(ropePosition: number): Winner {
  if (ropePosition > 0) return "A";
  if (ropePosition < 0) return "B";
  return "DRAW";
}