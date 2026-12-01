"use client";

interface GameHeaderProps {
  playerAName: string;
  playerBName: string;
  current: number;       // 1-based
  total: number;
  timeLeft: number;      // seconds
  active: boolean;       // whether timer is counting down
}

export function GameHeader({
  playerAName,
  playerBName,
  current,
  total,
  timeLeft,
  active,
}: GameHeaderProps) {
  const urgent = active && timeLeft <= 5;
  return (
    <header className="shrink-0 grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2 bg-white/85 backdrop-blur border-b border-slate-200">
      <div className="text-left truncate">
        <div className="text-[10px] uppercase text-slate-500">Player A</div>
        <div className="font-bold text-rope-red text-sm sm:text-base truncate">{playerAName}</div>
      </div>

      <div className="flex flex-col items-center">
        <div className="text-[10px] text-slate-500 leading-tight">
          Q {current}/{total}
        </div>
        <div
          className={`text-lg sm:text-xl font-extrabold tabular-nums ${
            urgent ? "text-rose-600 animate-pulse" : "text-slate-800"
          }`}
        >
          {active ? `${timeLeft}s` : "—"}
        </div>
      </div>

      <div className="text-right truncate">
        <div className="text-[10px] uppercase text-slate-500">Player B</div>
        <div className="font-bold text-rope-blue text-sm sm:text-base truncate">{playerBName}</div>
      </div>
    </header>
  );
}