"use client";

import { useState } from "react";
import { GameScene } from "@/components/three/GameScene";
import type { CharacterState } from "@/components/three/Character";

const STATES: CharacterState[] = [
  "idle",
  "pulling",
  "struggling",
  "recovering",
  "winning",
  "losing",
];

export default function DebugScenePage() {
  const [stateA, setStateA] = useState<CharacterState>("idle");
  const [stateB, setStateB] = useState<CharacterState>("idle");
  const [ropePos, setRopePos] = useState(0);

  const pullIntensity =
    stateA === "pulling" || stateB === "pulling" || stateA === "recovering" || stateB === "recovering"
      ? 1
      : 0;

  return (
    <main className="h-svh flex flex-col bg-slate-900 text-white overflow-hidden">
      <div className="h-[65svh] w-full">
        <GameScene
          playerA={{ name: "Aarav", state: stateA }}
          playerB={{ name: "Priya", state: stateB }}
          ropePosition={ropePos}
          pullIntensity={pullIntensity}
          allowOrbit
        />
      </div>

      <div className="flex-1 p-4 space-y-4 overflow-auto">
        <StateRow label="Player A" value={stateA} onChange={setStateA} activeClass="bg-red-600" />
        <StateRow label="Player B" value={stateB} onChange={setStateB} activeClass="bg-blue-600" />

        <div>
          <label className="text-xs text-slate-400">
            Rope position: <b>{ropePos > 0 ? `+${ropePos}` : ropePos}</b>
          </label>
          <input
            type="range"
            min={-3}
            max={3}
            step={1}
            value={ropePos}
            onChange={(e) => setRopePos(Number(e.target.value))}
            className="w-full mt-1"
          />
          <div className="flex justify-between text-[10px] text-slate-500 mt-1">
            <span>-3 (B side)</span>
            <span>0</span>
            <span>+3 (A side)</span>
          </div>
        </div>

        <button
          onClick={() => {
            setStateA("idle");
            setStateB("idle");
            setRopePos(0);
          }}
          className="w-full rounded-lg bg-slate-700 py-2 text-sm"
        >
          Reset all
        </button>
      </div>
    </main>
  );
}

function StateRow({
  label,
  value,
  onChange,
  activeClass,
}: {
  label: string;
  value: CharacterState;
  onChange: (s: CharacterState) => void;
  activeClass: string;
}) {
  return (
    <div>
      <label className="text-xs text-slate-400">{label} state</label>
      <div className="flex flex-wrap gap-2 mt-1">
        {STATES.map((s) => (
          <button
            key={s}
            onClick={() => onChange(s)}
            className={`px-3 py-1 rounded text-sm ${
              value === s ? `${activeClass} text-white` : "bg-slate-700 text-slate-200"
            }`}
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}