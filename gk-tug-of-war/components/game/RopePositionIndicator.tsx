"use client";

interface RopePositionIndicatorProps {
  position: number; // -3..3
}

export function RopePositionIndicator({ position }: RopePositionIndicatorProps) {
  const pct = ((position + 3) / 6) * 100;
  return (
    <div className="shrink-0 px-4 py-2 bg-white/70 border-y border-slate-200">
      <div className="flex items-center gap-2">
        <span className="text-[10px] font-bold text-rope-blue">B</span>
        <div className="relative flex-1 h-4">
          <div className="absolute inset-y-1/2 -translate-y-1/2 w-full h-1.5 rounded-full bg-gradient-to-r from-rope-blue via-slate-300 to-rope-red" />
          {[-3, -2, -1, 0, 1, 2, 3].map((p) => (
            <div
              key={p}
              className="absolute top-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-white/70"
              style={{ left: `${((p + 3) / 6) * 100}%`, transform: "translate(-50%, -50%)" }}
            />
          ))}
          <div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-2 border-slate-700 shadow transition-all duration-500 ease-out"
            style={{ left: `${pct}%` }}
          />
        </div>
        <span className="text-[10px] font-bold text-rope-red">A</span>
      </div>
      <div className="text-center text-[10px] text-slate-500 mt-0.5">
        Rope: <b>{position > 0 ? `+${position}` : position}</b>
      </div>
    </div>
  );
}