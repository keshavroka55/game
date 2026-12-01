"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion, useAnimationControls } from "framer-motion";
import { GameScene } from "@/components/three/GameScene";
import { GameHeader } from "@/components/game/GameHeader";
import { RopePositionIndicator } from "@/components/game/RopePositionIndicator";
import {
  QuestionPanel,
  type QuestionResult,
} from "@/components/game/QuestionPanel";
import { ImpactEffect } from "@/components/game/ImpactEffect";
import { VictoryOverlay } from "@/components/game/VictoryOverlay";
import { sfx } from "@/lib/sfx";
import type { CharacterState } from "@/components/three/Character";
import {
  TOTAL_QUESTIONS,
  QUESTION_TIME_SEC,
  pickRandomQuestions,
  computeRopeDelta,
  clampRope,
  determineWinner,
} from "@/lib/gameLogic";
import type { Question } from "@/lib/types";

type Phase = "question" | "reveal" | "finished";
const BOT_NAME = "Bot";
const BOT_CORRECT_PROB = 0.6;

export default function PracticePage() {
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [qIndex, setQIndex] = useState(0);
  const [ropePos, setRopePos] = useState(0);
  const [scores, setScores] = useState({ a: 0, b: 0 });
  const [phase, setPhase] = useState<Phase>("question");
  const [myAnswer, setMyAnswer] = useState<string | null>(null);
  const [botAnswer, setBotAnswer] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(QUESTION_TIME_SEC);
  const [charA, setCharA] = useState<CharacterState>("idle");
  const [charB, setCharB] = useState<CharacterState>("idle");
  const [pullIntensity, setPullIntensity] = useState(0);
  const [lastResult, setLastResult] = useState<QuestionResult | null>(null);
  const [impact, setImpact] = useState<{
    label: string;
    tone: "a" | "b" | "neutral";
  } | null>(null);

  const transitioning = useRef(false);
  const shakeControls = useAnimationControls();
  const lastTickSecond = useRef(-1);

  const question = questions?.[qIndex];

  /* 1) Load questions client-only */
  useEffect(() => {
    setQuestions(pickRandomQuestions(TOTAL_QUESTIONS));
  }, []);

  /* 2) Countdown */
  useEffect(() => {
    if (phase !== "question" || !questions) return;
    if (timeLeft <= 0) return;
    const id = setTimeout(() => setTimeLeft((v) => v - 1), 1000);
    return () => clearTimeout(id);
  }, [timeLeft, phase, questions]);

  /* 2b) Ticking sound at <= 5s */
  useEffect(() => {
    if (phase !== "question" || !questions) return;
    if (timeLeft <= 5 && timeLeft > 0 && lastTickSecond.current !== timeLeft) {
      lastTickSecond.current = timeLeft;
      sfx.tick();
    }
    if (timeLeft > 5) lastTickSecond.current = -1;
  }, [timeLeft, phase, questions]);

  /* 3) Bot answers */
  useEffect(() => {
    if (phase !== "question" || !question) return;
    setBotAnswer(null);
    const delay = 2000 + Math.random() * 8000;
    const shouldBeCorrect = Math.random() < BOT_CORRECT_PROB;
    const wrongOptions = question.options.filter(
      (o) => o !== question.correctAnswer,
    );
    const botChoice = shouldBeCorrect
      ? question.correctAnswer
      : wrongOptions[Math.floor(Math.random() * wrongOptions.length)];
    const id = setTimeout(() => setBotAnswer(botChoice), delay);
    return () => clearTimeout(id);
  }, [phase, qIndex, question]);

  /* 4) Reveal transition */
  useEffect(() => {
    if (phase !== "question" || transitioning.current) return;
    if (!question) return;
    const bothAnswered = myAnswer !== null && botAnswer !== null;
    const timeUp = timeLeft <= 0;
    if (!bothAnswered && !timeUp) return;
    transitioning.current = true;

    const aCorrect = myAnswer === question.correctAnswer;
    const bCorrect = botAnswer === question.correctAnswer;
    const delta = computeRopeDelta(aCorrect, bCorrect);

    setScores((s) => ({
      a: s.a + (aCorrect ? 1 : 0),
      b: s.b + (bCorrect ? 1 : 0),
    }));
    setLastResult({ aCorrect, bCorrect, delta });

    /* ---- Phase 5 additions ---- */
    if (delta > 0) {
      setCharA(ropePos < 0 ? "recovering" : "pulling");
      setCharB("struggling");
      setPullIntensity(1);
      setRopePos((p) => clampRope(p + delta));
      setImpact({ label: "+1 You", tone: "a" });
      sfx.pull();
      shakeControls.start({
        x: [0, -6, 5, -3, 2, 0],
        transition: { duration: 0.35 },
      });
    } else if (delta < 0) {
      setCharA("struggling");
      setCharB(ropePos > 0 ? "recovering" : "pulling");
      setPullIntensity(1);
      setRopePos((p) => clampRope(p + delta));
      setImpact({ label: `+1 ${BOT_NAME}`, tone: "b" });
      sfx.pull();
      shakeControls.start({
        x: [0, 6, -5, 3, -2, 0],
        transition: { duration: 0.35 },
      });
    } else {
      setCharA("idle");
      setCharB("idle");
      setImpact({ label: "No move", tone: "neutral" });
    }

    if (aCorrect) sfx.correct();
    else sfx.wrong();

    setTimeout(() => setImpact(null), 900);
    setPhase("reveal");
  }, [phase, myAnswer, botAnswer, timeLeft, question, ropePos, shakeControls]);

  /* 5) Fade rope vibration */
  useEffect(() => {
    if (pullIntensity === 0) return;
    const id = setTimeout(() => setPullIntensity(0), 700);
    return () => clearTimeout(id);
  }, [pullIntensity]);

  /* 6) Advance after reveal */
  useEffect(() => {
    if (phase !== "reveal" || !questions) return;
    const id = setTimeout(() => {
      transitioning.current = false;
      setMyAnswer(null);
      setBotAnswer(null);
      setLastResult(null);
      setCharA("idle");
      setCharB("idle");
      setPullIntensity(0);
      if (qIndex + 1 >= questions.length) {
        setPhase("finished");
      } else {
        setQIndex((i) => i + 1);
        setTimeLeft(QUESTION_TIME_SEC);
        setPhase("question");
      }
    }, 2800);
    return () => clearTimeout(id);
  }, [phase, qIndex, questions]);

  /* 7) Win/lose poses + victory sound */
  useEffect(() => {
    if (phase !== "finished") return;
    const w = determineWinner(ropePos);
    if (w === "A") {
      setCharA("winning");
      setCharB("losing");
      sfx.victory();
    } else if (w === "B") {
      setCharA("losing");
      setCharB("winning");
      sfx.defeat();
    } else {
      setCharA("idle");
      setCharB("idle");
      sfx.reveal();
    }
  }, [phase, ropePos]);

  const handleAnswer = useCallback(
    (answer: string) => {
      if (phase !== "question" || myAnswer !== null) return;
      setMyAnswer(answer);
    },
    [phase, myAnswer],
  );

  const resetGame = useCallback(() => {
    transitioning.current = false;
    lastTickSecond.current = -1;
    setQuestions(pickRandomQuestions(TOTAL_QUESTIONS));
    setQIndex(0);
    setRopePos(0);
    setScores({ a: 0, b: 0 });
    setPhase("question");
    setMyAnswer(null);
    setBotAnswer(null);
    setTimeLeft(QUESTION_TIME_SEC);
    setCharA("idle");
    setCharB("idle");
    setPullIntensity(0);
    setLastResult(null);
    setImpact(null);
  }, []);

  const winner = useMemo(
    () => (phase === "finished" ? determineWinner(ropePos) : null),
    [phase, ropePos],
  );

  /* Loading guard */
  if (!questions || !question) {
    return (
      <main className="relative flex flex-col h-svh w-full items-center justify-center bg-sand">
        <div className="w-10 h-10 border-4 border-rope-red border-t-transparent rounded-full animate-spin" />
        <p className="mt-3 text-sm text-slate-500">Loading questions…</p>
      </main>
    );
  }

  /* ---------- Finished view ---------- */
  if (phase === "finished") {
    return (
      <main className="relative flex flex-col h-svh w-full overflow-hidden bg-sand">
        <VictoryOverlay
          winnerName={winner === "A" ? "You" : winner === "B" ? BOT_NAME : "Nobody"}
          isDraw={winner === "DRAW"}
          isMe={winner === "A"}
        />

        <div className="h-[50svh] w-full shrink-0">
          <GameScene
            playerA={{ name: "You", state: charA }}
            playerB={{ name: BOT_NAME, state: charB }}
            ropePosition={ropePos}
            pullIntensity={0}
          />
        </div>

        <div className="flex-1 flex items-center justify-center px-4">
          <div className="w-full max-w-sm rounded-2xl bg-white shadow-xl p-6 text-center">
            <h2
              className={`text-2xl font-extrabold mb-1 ${
                winner === "A"
                  ? "text-rope-red"
                  : winner === "B"
                  ? "text-rope-blue"
                  : "text-slate-700"
              }`}
            >
              {winner === "A" && "You Win! 🏆"}
              {winner === "B" && "Bot Wins 🤖"}
              {winner === "DRAW" && "Draw 🤝"}
            </h2>
            <p className="text-sm text-slate-500 mb-3">
              Final rope:{" "}
              <b>{ropePos > 0 ? `+${ropePos}` : ropePos}</b>
            </p>
            <div className="grid grid-cols-2 gap-2 text-sm mb-4">
              <div className="rounded-lg bg-rose-50 p-2">
                <div className="text-xs text-slate-500">You</div>
                <div className="font-bold text-rope-red">
                  {scores.a} / {questions.length}
                </div>
              </div>
              <div className="rounded-lg bg-blue-50 p-2">
                <div className="text-xs text-slate-500">Bot</div>
                <div className="font-bold text-rope-blue">
                  {scores.b} / {questions.length}
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <button
                onClick={resetGame}
                className="w-full rounded-xl bg-rope-red text-white font-semibold py-2.5 active:scale-[.98] transition"
              >
                Play Again
              </button>
              <Link
                href="/"
                className="w-full rounded-xl border-2 border-slate-200 text-slate-700 font-semibold py-2.5 text-center active:scale-[.98] transition"
              >
                Back to Home
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  /* ---------- Playing view ---------- */
  return (
    <motion.main
      animate={shakeControls}
      className="relative flex flex-col h-svh w-full overflow-hidden bg-sand"
    >
      <GameHeader
        playerAName="You"
        playerBName={BOT_NAME}
        current={qIndex + 1}
        total={questions.length}
        timeLeft={timeLeft}
        active={phase === "question"}
      />

      <div className="relative h-[38svh] min-h-[220px] md:h-[52svh] w-full shrink-0">
        <GameScene
          playerA={{ name: "You", state: charA }}
          playerB={{ name: BOT_NAME, state: charB }}
          ropePosition={ropePos}
          pullIntensity={pullIntensity}
        />
        <ImpactEffect
          show={!!impact}
          label={impact?.label ?? null}
          tone={impact?.tone ?? "neutral"}
        />
      </div>

      <RopePositionIndicator position={ropePos} />

      <QuestionPanel
        question={question}
        myAnswer={myAnswer}
        revealed={phase === "reveal"}
        lastResult={lastResult}
        onAnswer={handleAnswer}
        playerAName="You"
        playerBName={BOT_NAME}
      />

      <div className="sm:hidden landscape:hidden fixed bottom-2 left-1/2 -translate-x-1/2 bg-black/70 text-white text-[10px] px-3 py-1 rounded-full z-40 pointer-events-none">
        Rotate for best experience
      </div>
    </motion.main>
  );
}