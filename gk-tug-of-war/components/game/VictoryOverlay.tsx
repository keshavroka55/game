"use client";

import { motion } from "framer-motion";

interface VictoryOverlayProps {
  winnerName: string;
  isDraw: boolean;
  isMe: boolean; // whether the local player is the winner
}

const COLORS = ["#e63946", "#2563eb", "#f59e0b", "#10b981", "#a855f7", "#ef4444"];

function Confetti() {
  const pieces = Array.from({ length: 48 });
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {pieces.map((_, i) => {
        const left = Math.random() * 100;
        const delay = Math.random() * 0.8;
        const duration = 2 + Math.random() * 1.5;
        const size = 6 + Math.random() * 8;
        const color = COLORS[i % COLORS.length];
        return (
          <motion.div
            key={i}
            initial={{ y: -40, opacity: 1, rotate: 0 }}
            animate={{ y: "110vh", rotate: 360 + Math.random() * 360 }}
            transition={{ duration, delay, ease: "easeIn" }}
            style={{
              position: "absolute",
              left: `${left}%`,
              width: size,
              height: size,
              borderRadius: i % 2 === 0 ? "50%" : 2,
              background: color,
            }}
          />
        );
      })}
    </div>
  );
}

export function VictoryOverlay({ winnerName, isDraw, isMe }: VictoryOverlayProps) {
  if (isDraw) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-30">
      <Confetti />
      <motion.div
        initial={{ scale: 0.4, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.15 }}
        className="absolute top-[14%] left-1/2 -translate-x-1/2"
      >
        <div
          className={`rounded-3xl px-8 py-4 shadow-2xl text-center ${
            isMe
              ? "bg-gradient-to-br from-amber-400 to-amber-600"
              : "bg-gradient-to-br from-slate-600 to-slate-800"
          }`}
        >
          <div className="text-5xl mb-1">{isMe ? "🏆" : "🎗️"}</div>
          <div className="text-white font-extrabold text-xl sm:text-2xl tracking-tight">
            {winnerName} wins!
          </div>
          <div className="text-white/85 text-xs mt-1">
            {isMe ? "You pulled them across the line" : "Better luck next time"}
          </div>
        </div>
      </motion.div>
    </div>
  );
}