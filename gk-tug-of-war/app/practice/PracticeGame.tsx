"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { GameScene } from "@/components/three/GameScene";
import { GameHeader } from "@/components/game/GameHeader";
import { RopePositionIndicator } from "@/components/game/RopePositionIndicator";
import {
  QuestionPanel,
  type QuestionResult,
} from "@/components/game/QuestionPanel";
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
  const [questions, setQuestions] = useState<Question[]>(() =>
    pickRandomQuestions(TOTAL_QUESTIONS),
  );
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

  const transitioning = useRef(false);
  const question = questions[qIndex];

  /* ---------- Countdown ---------- */
  useEffect(() => {
    if (phase !== "question") return;
    if (timeLeft <= 0) return;
    const id = setTimeout(() => setTimeLeft((v) => v - 1), 1000);
    return () => clearTimeout(id);
  }, [timeLeft, phase]);

  /* ---------- Bot answers ---------- */
  useEffect(() => {
    if (phase !== "question" || !question) return;
    setBotAnswer(null);
    const delay = 2000 + Math.random() * 8000;
    const shouldBeCorrect = Math.random() < BOT_CORRECT_PROB;
    const wrongOptions = question.options.filter((o) => o !== question.correctAnswer);
    const botChoice = shouldBeCorrect
      ? question.correctAnswer
      : wrongOptions[Math.floor(Math.random() * wrongOptions.length)];
    const id = setTimeout(() => setBotAnswer(botChoice), delay);
    return () => clearTimeout(id);
  }, [phase, qIndex, question]);

  /* ---------- Reveal transition (both answered OR time up) ---------- */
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

    if (delta > 0) {
      setCharA(ropePos < 0 ? "recovering" : "pulling");
      setCharB("struggling");
      setPullIntensity(1);
      setRopePos((p) => clampRope(p + delta));
    } else if (delta < 0) {
      setCharA("struggling");
      setCharB(ropePos > 0 ? "recovering" : "pulling");
      setPullIntensity(1);
      setRopePos((p) => clampRope(p + delta));
    } else {
      setCharA("idle");
      setCharB("idle");
    }

    setPhase("reveal");
  }, [phase, myAnswer, botAnswer, timeLeft, question, ropePos]);

  /* ---------- Fade out rope vibration ---------- */
  useEffect(() => {
    if (pullIntensity === 0) return;
    const id = setTimeout(() => setPullIntensity(0), 700);
    return () => clearTimeout(id);
  }, [pullIntensity]);

  /* ---------- Advance after reveal ---------- */
  useEffect(() => {
    if (phase !== "reveal") return;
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
  }, [phase, qIndex, questions.length]);

  /* ---------- Game over → character win/lose poses ---------- */
  useEffect(() => {
    if (phase !== "finished") return;
    const winner = determineWinner(ropePos);
    if (winner === "A") { setCharA("winning"); setCharB("losing"); }
    else if (winner === "B") { setCharA("losing"); setCharB("winning"); }
    else { setCharA("idle"); setCharB("idle"); }
  }, [phase, ropePos]);

  /* ---------- Handlers ---------- */
  const handleAnswer = useCallback(
    (answer: string) => {
      if (phase !== "question" || myAnswer !== null) return;
      setMyAnswer(answer);
    },
    [phase, myAnswer],
  );

  const resetGame = useCallback(() => {
    transitioning.current = false;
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
  }, []);

  const winner = useMemo(() => (phase === "finished" ? determineWinner(ropePos) : null), [phase, ropePos]);

  /* ---------- Render ---------- */
  return (
    <main className="relative flex flex-col h-svh w-full overflow-hidden bg-sand">
      <GameHeader
        playerAName="You"
        playerBName={BOT_NAME}
        current={qIndex + 1}
        total={questions.length}
        timeLeft={timeLeft}
        active={phase === "question"}
      />

      <div className="h-[40svh] md:h-[52svh] w-full shrink-0">
        <GameScene
          playerA={{ name: "You", state: charA }}
          playerB={{ name: BOT_NAME, state: charB }}
          ropePosition={ropePos}
          pullIntensity={pullIntensity}
        />
      </div>

      <RopePositionIndicator position={ropePos} />

      {phase !== "finished" && question && (
        <QuestionPanel
          question={question}
          myAnswer={myAnswer}
          revealed={phase === "reveal"}
          lastResult={lastResult}
          onAnswer={handleAnswer}
          playerAName="You"
          playerBName={BOT_NAME}
        />
      )}

      {phase === "finished" && (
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
              Final rope: <b>{ropePos > 0 ? `+${ropePos}` : ropePos}</b>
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
      )}
    </main>
  );
}