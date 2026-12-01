"use client";

import { AnimatePresence, motion } from "framer-motion";

interface ImpactEffectProps {
  show: boolean;
  label: string | null;    // "+1 Aarav" / "-1 Priya" / "No move"
  tone: "a" | "b" | "neutral";
}

export function ImpactEffect({ show, label, tone }: ImpactEffectProps) {
  const color =
    tone === "a" ? "text-rope-red" : tone === "b" ? "text-rope-blue" : "text-slate-600";
  const bg =
    tone === "a"
      ? "from-rose-500/90 to-rose-600/90"
      : tone === "b"
      ? "from-blue-500/90 to-blue-600/90"
      : "from-slate-400/90 to-slate-500/90";

  return (
    <AnimatePresence>
      {show && label && (
        <motion.div
          key={label + Date.now()}
          initial={{ opacity: 0, scale: 0.7, y: 0 }}
          animate={{ opacity: 1, scale: 1, y: -30 }}
          exit={{ opacity: 0, scale: 1.1, y: -60 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="pointer-events-none absolute inset-0 flex items-center justify-center z-20"
        >
          <div
            className={`px-5 py-2 rounded-2xl bg-gradient-to-br ${bg} shadow-xl`}
          >
            <span className={`text-2xl font-extrabold text-white tracking-wide ${color === "text-rope-red" ? "" : ""}`}>
              {label}
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}