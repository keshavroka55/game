"use client";

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as any).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType = "sine",
  gain = 0.15,
  delay = 0,
) {
  const ac = getCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

function sweep(from: number, to: number, duration: number, gain = 0.12) {
  const ac = getCtx();
  if (!ac) return;
  const t0 = ac.currentTime;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(from, t0);
  osc.frequency.exponentialRampToValueAtTime(to, t0 + duration);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

export const sfx = {
  /** rope pull thump */
  pull() {
    sweep(180, 70, 0.18, 0.2);
    tone(60, 0.12, "square", 0.08);
  },

  /** correct answer — bright two-note chime */
  correct() {
    tone(660, 0.12, "sine", 0.12);
    tone(990, 0.18, "sine", 0.1, 0.08);
  },

  /** wrong answer — short buzz */
  wrong() {
    tone(180, 0.18, "sawtooth", 0.08);
  },

  /** reveal who won the round */
  reveal() {
    tone(440, 0.08, "triangle", 0.06);
  },

  /** countdown tick, plays at <= 5 s */
  tick() {
    tone(880, 0.04, "sine", 0.05);
  },

  /** victory fanfare */
  victory() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      tone(f, 0.32, "triangle", 0.13, i * 0.13),
    );
  },

  /** defeat slide */
  defeat() {
    sweep(400, 120, 0.7, 0.14);
  },
};