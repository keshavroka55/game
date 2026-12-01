"use client";

import { motion } from "framer-motion";
import type { Question } from "@/lib/types";
import { AnswerButton } from "@/components/quiz/AnswerButton";

export interface QuestionResult {
  aCorrect: boolean;
  bCorrect: boolean;
  delta: number;
}

interface QuestionPanelProps {
  question: Question;
  myAnswer: string | null;
  revealed: boolean;
  lastResult: QuestionResult | null;
  onAnswer: (answer: string) => void;
  playerAName: string;
  playerBName: string;
}

export function QuestionPanel({
  question,
  myAnswer,
  revealed,
  lastResult,
  onAnswer,
  playerAName,
  playerBName,
}: QuestionPanelProps) {
  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3">
      <div className="max-w-xl mx-auto">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-[10px] uppercase tracking-wide bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full">
            {question.category}
          </span>
          <span className="text-[10px] uppercase text-slate-500">{question.difficulty}</span>
        </div>

        <h2 className="text-base sm:text-lg font-semibold leading-snug mb-3">
          {question.question}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {question.options.map((opt, i) => {
            const label = String.fromCharCode(65 + i);
            const isSelected = myAnswer === opt;
            const isCorrect = revealed && opt === question.correctAnswer;
            const isWrongSelected = revealed && isSelected && opt !== question.correctAnswer;
            return (
              <AnswerButton
                key={opt}
                label={label}
                text={opt}
                selected={isSelected && !revealed}
                correct={isCorrect}
                wrongSelected={isWrongSelected}
                disabled={revealed || myAnswer !== null}
                onClick={() => onAnswer(opt)}
              />
            );
          })}
        </div>

        {revealed && lastResult && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-3 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-sm"
          >
            <div className="flex flex-wrap gap-x-4 gap-y-0.5">
              <span>
                <b className="text-rope-red">{playerAName}:</b>{" "}
                {lastResult.aCorrect ? "✅ correct" : "❌ wrong"}
              </span>
              <span>
                <b className="text-rope-blue">{playerBName}:</b>{" "}
                {lastResult.bCorrect ? "✅ correct" : "❌ wrong"}
              </span>
              <span className="text-slate-600">
                {lastResult.delta > 0 && "→ pulls to A side"}
                {lastResult.delta < 0 && "→ pulls to B side"}
                {lastResult.delta === 0 && "→ no move"}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">{question.explanation}</p>
          </motion.div>
        )}
      </div>
    </div>
  );
}