export type Side = "A" | "B";
export type Phase = "waiting" | "playing" | "finished";

export interface PublicPlayer {
  id: string;
  name: string;
  ready: boolean;
}

export interface PublicRoom {
  code: string;
  players: PublicPlayer[];
  phase: Phase;
}

export interface Question {
  id: number;
  question: string;
  options: string[];
  correctAnswer: string;
  category: string;
  difficulty: string;
  explanation: string;
}

export type RopePosition = -3 | -2 | -1 | 0 | 1 | 2 | 3;