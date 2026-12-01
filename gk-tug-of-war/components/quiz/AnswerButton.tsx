"use client";

import { motion } from "framer-motion";

interface AnswerButtonProps {
  label: string;          // "A" | "B" | "C" | "D"
  text: string;
  selected: boolean;
  correct: boolean;       // only true when revealed AND this is the correct answer
  wrongSelected: boolean; // true when revealed AND this was selected AND wrong
  disabled: boolean;
  onClick: () => void;
}

export function AnswerButton({
  label,
  text,
  selected,
  correct,
  wrongSelected,
  disabled,
  onClick,
}: AnswerButtonProps) {
  const base =
    "flex items-center gap-3 w-full text-left rounded-xl px-4 py-3 border-2 transition-colors duration-200 text-sm sm:text-base font-medium";
  let tone = "bg-white border-slate-200 text-slate-800 hover:border-rope-red";
  if (correct) tone = "bg-emerald-500 border-emerald-600 text-white";
  else if (wrongSelected) tone = "bg-rose-500 border-rose-600 text-white";
  else if (selected) tone = "bg-rose-50 border-rope-red text-rope-red";
  else if (disabled) tone = "bg-slate-100 border-slate-200 text-slate-400";

  return (
    <motion.button
      type="button"
      whileTap={{ scale: disabled ? 1 : 0.97 }}
      onClick={onClick}
      disabled={disabled}
      className={`${base} ${tone}`}
    >
      <span
        className={`flex-none w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
          correct || wrongSelected ? "bg-white/25" : "bg-slate-100"
        }`}
      >
        {label}
      </span>
      <span className="flex-1">{text}</span>
    </motion.button>
  );
}