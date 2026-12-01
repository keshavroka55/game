"use client";

import { useEffect, useRef, useState } from "react";
import { getSocket } from "@/lib/socket";
import { GameScene } from "@/components/three/GameScene";
import { GameHeader } from "@/components/game/GameHeader";
import { RopePositionIndicator } from "@/components/game/RopePositionIndicator";
import {
    QuestionPanel,
    type QuestionResult,
} from "@/components/game/QuestionPanel";
import type { CharacterState } from "@/components/three/Character";
import type { PublicPlayer, Question, Side } from "@/lib/types";

import { AnimatePresence, motion, useAnimationControls } from "framer-motion";
import { ImpactEffect } from "@/components/game/ImpactEffect";
import { VictoryOverlay } from "@/components/game/VictoryOverlay";
import { sfx } from "@/lib/sfx";

interface RoomGameProps {
    code: string;
    players: PublicPlayer[];
    mySocketId: string;
    mySide: Side;
    onExit: () => void;
}

type Winner = Side | "DRAW";

export function RoomGame({
    code,
    players,
    mySocketId,
    mySide,
    onExit,
}: RoomGameProps) {
    const socket = getSocket();

    const playerAName = players[0]?.name ?? "Player A";
    const playerBName = players[1]?.name ?? "Player B";

    const [question, setQuestion] = useState<Question | null>(null);
    const [questionIndex, setQuestionIndex] = useState(0);
    const [myAnswer, setMyAnswer] = useState<string | null>(null);
    const [opponentAnswered, setOpponentAnswered] = useState(false);
    const [revealed, setRevealed] = useState(false);
    const [lastResult, setLastResult] = useState<QuestionResult | null>(null);
    const [ropePosition, setRopePosition] = useState(0);
    const [scores, setScores] = useState({ A: 0, B: 0 });
    const [timeLeft, setTimeLeft] = useState(15);
    const [charA, setCharA] = useState<CharacterState>("idle");
    const [charB, setCharB] = useState<CharacterState>("idle");
    const [pullIntensity, setPullIntensity] = useState(0);
    const [finished, setFinished] = useState(false);
    const [winner, setWinner] = useState<Winner | null>(null);
    const [disconnected, setDisconnected] = useState(false);

    const [impact, setImpact] = useState<{ label: string; tone: "a" | "b" | "neutral" } | null>(null);
    const shakeControls = useAnimationControls();
    const [lastTickSecond, setLastTickSecond] = useState(-1);

    const startedAtRef = useRef(0);

    /* Timer — computed from startedAt, so client clock skew doesn't drift */
    useEffect(() => {
        if (finished || !question) return;
        const id = setInterval(() => {
            const elapsed = (Date.now() - startedAtRef.current) / 1000;
            setTimeLeft(Math.max(0, Math.ceil(15 - elapsed)));
        }, 250);
        return () => clearInterval(id);
    }, [question, finished]);


    // ticking sound one
    useEffect(() => {
        if (!question || finished || revealed) return;
        if (timeLeft <= 5 && timeLeft > 0 && timeLeft !== lastTickSecond) {
            setLastTickSecond(timeLeft);
            sfx.tick();
        }
        if (timeLeft > 5 && lastTickSecond !== -1) setLastTickSecond(-1);
    }, [timeLeft, question, finished, revealed, lastTickSecond]);

    /* Socket listeners */
    useEffect(() => {
        const onQuestion = (p: any) => {
            startedAtRef.current = Date.now();
            setQuestion(p.question);
            setQuestionIndex(p.index);
            setMyAnswer(null);
            setOpponentAnswered(false);
            setRevealed(false);
            setLastResult(null);
            setCharA("idle");
            setCharB("idle");
            setPullIntensity(0);
            setTimeLeft(p.timeLimit);
        };

        const onOpponent = (p: any) => {
            if (p.playerId !== mySocketId) setOpponentAnswered(true);
        };

        const onResult = (p: any) => {
            setRevealed(true);
            setRopePosition(p.newRopePosition);
            setScores(p.scores);
            setLastResult({ aCorrect: p.aCorrect, bCorrect: p.bCorrect, delta: p.delta });

            const delta: number = p.delta;
            const prevRope: number = p.prevRopePosition;

            if (delta > 0) {
                setCharA(prevRope < 0 ? "recovering" : "pulling");
                setCharB("struggling");
                setPullIntensity(1);
                setImpact({ label: `+1 ${playerAName}`, tone: "a" });
                sfx.pull();
                shakeControls.start({
                    x: [0, -6, 5, -3, 2, 0],
                    transition: { duration: 0.35 },
                });
            } else if (delta < 0) {
                setCharA("struggling");
                setCharB(prevRope > 0 ? "recovering" : "pulling");
                setPullIntensity(1);
                setImpact({ label: `+1 ${playerBName}`, tone: "b" });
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

            if (p.aCorrect && mySide === "A") sfx.correct();
            else if (p.bCorrect && mySide === "B") sfx.correct();
            else sfx.wrong();

            setTimeout(() => setImpact(null), 900);
            setTimeout(() => setPullIntensity(0), 700);
        };

        const onOver = (p: any) => {
            setFinished(true);
            setWinner(p.winner);
            setRopePosition(p.finalRopePosition);
            setScores(p.scores);
            if (p.reason === "disconnect") setDisconnected(true);
            if (p.winner === "A") { setCharA("winning"); setCharB("losing"); }
            else if (p.winner === "B") { setCharA("losing"); setCharB("winning"); }
            else { setCharA("idle"); setCharB("idle"); }

            if (p.winner === "DRAW") sfx.reveal();
            else if (p.winner === mySide) sfx.victory();
            else sfx.defeat();
        };

        socket.on("question_start", onQuestion);
        socket.on("opponent_answered", onOpponent);
        socket.on("question_result", onResult);
        socket.on("game_over", onOver);

        return () => {
            socket.off("question_start", onQuestion);
            socket.off("opponent_answered", onOpponent);
            socket.off("question_result", onResult);
            socket.off("game_over", onOver);
        };
    }, [socket, mySocketId]);

    const handleAnswer = (answer: string) => {
        if (revealed || myAnswer !== null || finished) return;
        setMyAnswer(answer);
        socket.emit("submit_answer", { code, answer });
    };

    const handlePlayAgain = () => {
        socket.emit("play_again", { code });
    };

    /* ---------- Finished view ---------- */
    if (finished) {
        const winnerName =
            winner === "A" ? playerAName : winner === "B" ? playerBName : "Nobody";

        return (
            <main className="relative flex flex-col h-svh w-full overflow-hidden bg-sand">
                <VictoryOverlay
                    winnerName={winnerName}
                    isDraw={winner === "DRAW"}
                    isMe={winner === mySide}
                />

                <div className="h-[50svh] w-full shrink-0">
                    <GameScene
                        playerA={{ name: playerAName, state: charA }}
                        playerB={{ name: playerBName, state: charB }}
                        ropePosition={ropePosition}
                        pullIntensity={0}
                    />
                </div>

                <div className="flex-1 flex items-center justify-center px-4">
                    <div className="w-full max-w-sm rounded-2xl bg-white shadow-xl p-6 text-center">
                        <h2
                            className={`text-2xl font-extrabold mb-1 ${winner === "A"
                                    ? "text-rope-red"
                                    : winner === "B"
                                        ? "text-rope-blue"
                                        : "text-slate-700"
                                }`}
                        >
                            {winner === "A" && `${playerAName} Wins! 🏆`}
                            {winner === "B" && `${playerBName} Wins! 🏆`}
                            {winner === "DRAW" && "Draw 🤝"}
                        </h2>

                        {disconnected && (
                            <p className="text-xs text-amber-600 mb-1">Opponent disconnected</p>
                        )}

                        <p className="text-sm text-slate-500 mb-3">
                            Final rope:{" "}
                            <b>{ropePosition > 0 ? `+${ropePosition}` : ropePosition}</b>
                        </p>

                        <div className="grid grid-cols-2 gap-2 text-sm mb-4">
                            <div className="rounded-lg bg-rose-50 p-2">
                                <div className="text-xs text-slate-500 truncate">{playerAName}</div>
                                <div className="font-bold text-rope-red">{scores.A} / 10</div>
                            </div>
                            <div className="rounded-lg bg-blue-50 p-2">
                                <div className="text-xs text-slate-500 truncate">{playerBName}</div>
                                <div className="font-bold text-rope-blue">{scores.B} / 10</div>
                            </div>
                        </div>

                        <div className="flex flex-col gap-2">
                            <button
                                onClick={handlePlayAgain}
                                disabled={disconnected}
                                className="w-full rounded-xl bg-rope-red text-white font-semibold py-2.5 active:scale-[.98] disabled:opacity-50"
                            >
                                Play Again
                            </button>
                            <button
                                onClick={onExit}
                                className="w-full rounded-xl border-2 border-slate-200 text-slate-700 font-semibold py-2.5 active:scale-[.98]"
                            >
                                Leave Room
                            </button>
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
                playerAName={playerAName}
                playerBName={playerBName}
                current={questionIndex + 1}
                total={10}
                timeLeft={timeLeft}
                active={!revealed}
            />

            <div className="relative h-[38svh] min-h-[220px] md:h-[52svh] w-full shrink-0">
                <GameScene
                    playerA={{ name: playerAName, state: charA }}
                    playerB={{ name: playerBName, state: charB }}
                    ropePosition={ropePosition}
                    pullIntensity={pullIntensity}
                />
                <ImpactEffect
                    show={!!impact}
                    label={impact?.label ?? null}
                    tone={impact?.tone ?? "neutral"}
                />
            </div>

            <RopePositionIndicator position={ropePosition} />

            {mySide === "A" && opponentAnswered && !myAnswer && !revealed && (
                <p className="text-center text-[11px] text-slate-500 pt-1">
                    {playerBName} answered — your turn
                </p>
            )}
            {mySide === "B" && opponentAnswered && !myAnswer && !revealed && (
                <p className="text-center text-[11px] text-slate-500 pt-1">
                    {playerAName} answered — your turn
                </p>
            )}

            {question && (
                <QuestionPanel
                    question={question}
                    myAnswer={myAnswer}
                    revealed={revealed}
                    lastResult={lastResult}
                    onAnswer={handleAnswer}
                    playerAName={playerAName}
                    playerBName={playerBName}
                />
            )}

            {/* Portrait hint on very small phones */}
            <div className="sm:hidden landscape:hidden fixed bottom-2 left-1/2 -translate-x-1/2 bg-black/70 text-white text-[10px] px-3 py-1 rounded-full z-40 pointer-events-none">
                Rotate for best experience
            </div>
        </motion.main>
    );
}