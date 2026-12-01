"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { getSocket } from "@/lib/socket";
import type { PublicRoom, PublicPlayer } from "@/lib/types";

import { RoomGame } from "./RoomGame";
import type { Side } from "@/lib/types";

type PlayerCardProps = {
    label: string;
    player?: PublicPlayer;
    isMe?: boolean;
};

function PlayerCard({ label, player, isMe }: PlayerCardProps) {
    return (
        <div className="rounded-2xl bg-white/80 border border-white/60 p-4 text-center shadow-sm">
            <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
            <div className="mt-1 font-semibold text-slate-800">
                {player ? player.name : "Waiting..."}
            </div>
            <div className="mt-2 text-xs">
                {player ? (
                    <span className={player.ready ? "text-emerald-600" : "text-slate-500"}>
                        {player.ready ? "Ready" : "Not ready"}
                    </span>
                ) : (
                    <span className="text-slate-400">—</span>
                )}
            </div>
            {isMe && <div className="mt-2 text-[11px] text-rope-blue font-medium">You</div>}
        </div>
    );
}

export default function RoomClient() {
    const params = useParams<{ code: string }>();
    const router = useRouter();
    const code = (params.code ?? "").toString().toUpperCase();

    const [room, setRoom] = useState<PublicRoom | null>(null);
    const [me, setMe] = useState<string | null>(null);
    const [mySide, setMySide] = useState<Side | null>(null);

    const [name, setName] = useState("");
    const [needsName, setNeedsName] = useState(false);
    const [pendingName, setPendingName] = useState("");
    const [copied, setCopied] = useState(false);
    const [error, setError] = useState<string | null>(null);

    /* 1) Read stored name — prompt if this is a shared-link first visit */
    useEffect(() => {
        const stored = sessionStorage.getItem("gk:name") ?? "";
        if (stored) setName(stored);
        else setNeedsName(true);
    }, []);

    /* 2) Join + listen for room updates */
    useEffect(() => {
        if (!name) return;
        const socket = getSocket();
        socket.connect();

        const onRoom = (r: PublicRoom) => setRoom(r);
        socket.on("room_update", onRoom);

        const tryJoin = () => {
            socket.emit("join_room", { code, name }, (res: any) => {
                if (res?.ok) {
                    setMe(res.playerId as string);
                    setRoom(res.room);
                } else if (res?.error === "Already joined") {
                    setMe(res.playerId as string);
                    if (res.room) setRoom(res.room);
                } else {
                    setError(res?.error ?? "Could not join room");
                }
            });
        };
        if (socket.connected) tryJoin();
        else socket.on("connect", tryJoin);

        return () => {
            socket.off("room_update", onRoom);
            socket.off("connect", tryJoin);
        };
    }, [code, name]);

    const myPlayer = useMemo(() => room?.players.find(p => p.id === me), [room, me]);
    const bothReady = room?.players.length === 2 && room.players.every(p => p.ready);

    useEffect(() => {
        if (!room || !me) return;
        const idx = room.players.findIndex((p) => p.id === me);
        if (idx === 0) setMySide("A");
        else if (idx === 1) setMySide("B");
    }, [room, me]);

    function submitName(e: React.FormEvent) {
        e.preventDefault();
        const trimmed = pendingName.trim();
        if (trimmed.length < 2) return;
        sessionStorage.setItem("gk:name", trimmed);
        setName(trimmed);
        setNeedsName(false);
    }

    function toggleReady() {
        getSocket().emit("player_ready", { code, ready: !myPlayer?.ready }, () => { });
    }

    async function copyInvite() {
        await navigator.clipboard.writeText(`${window.location.origin}/room/${code}`);
        setCopied(true); setTimeout(() => setCopied(false), 1500);
    }

    function leave() {
        getSocket().disconnect();     // server removes us from rooms
        router.push("/");
    }

    function startGame() {
        getSocket().emit("start_game", { code }, (res: any) => {
            if (!res?.ok) setError(res?.error ?? "Could not start game");
        });
    }

    /* ---- Render ---- */
    if (error) {
        return (
            <main className="min-h-svh flex items-center justify-center px-4">
                <div className="text-center">
                    <p className="text-lg font-semibold text-red-600">{error}</p>
                    <button onClick={() => router.push("/")} className="mt-4 rounded-xl bg-rope-red text-white px-5 py-2">
                        Back
                    </button>
                </div>
            </main>
        );
    }

    //game mode
    if (
        (room?.phase === "playing" || room?.phase === "finished") &&
        mySide &&
        me
    ) {
        return (
            <RoomGame
                code={code}
                players={room.players}
                mySocketId={me}
                mySide={mySide}
                onExit={leave}
            />
        );
    }

    return (
        <main className="min-h-svh flex flex-col bg-gradient-to-b from-sky to-sand overflow-hidden">
            <header className="w-full px-4 py-3 grid grid-cols-3 items-center bg-white/60 backdrop-blur border-b border-white/40">
                <button onClick={leave} className="text-sm text-slate-600 text-left">← Leave</button>
                <div className="text-center">
                    <div className="text-[10px] uppercase text-slate-500">Room</div>
                    <div className="font-bold text-lg tracking-widest">{code}</div>
                </div>
                <button onClick={copyInvite} className="text-sm rounded-lg bg-rope-blue text-white px-3 py-1.5 justify-self-end">
                    {copied ? "Copied!" : "Copy link"}
                </button>
            </header>

            <div className="flex-1 flex flex-col items-center justify-center px-4 py-6 gap-6">
                <motion.h1
                    initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
                    className="text-2xl sm:text-3xl font-bold text-center text-rope-red"
                >
                    {room?.players.length === 2 ? "Both players in — ready up!" : "Waiting for opponent…"}
                </motion.h1>

                <div className="w-full max-w-md grid grid-cols-2 gap-3 sm:gap-4">
                    <PlayerCard label="Player A" player={room?.players[0]} isMe={room?.players[0]?.id === me} />
                    <PlayerCard label="Player B" player={room?.players[1]} isMe={room?.players[1]?.id === me} />
                </div>

                <button
                    onClick={toggleReady} disabled={!myPlayer}
                    className={`w-full max-w-xs rounded-xl font-semibold py-3 transition active:scale-[.98] disabled:opacity-50 ${myPlayer?.ready
                        ? "bg-emerald-500 text-white"
                        : "bg-white border-2 border-rope-red text-rope-red"
                        }`}
                >
                    {myPlayer?.ready ? "Ready ✓ (tap to cancel)" : "I'm Ready"}
                </button>

                <button
                    onClick={startGame}
                    disabled={!bothReady}
                    className="w-full max-w-xs rounded-xl bg-rope-red text-white font-semibold py-3 disabled:opacity-40"
                >
                    Start Game
                </button>

                <p className="text-xs text-slate-500 text-center">
                    Share this link:{" "}
                    <code className="bg-white/70 px-1.5 py-0.5 rounded">/room/{code}</code>
                </p>
            </div>

            {/* Shared-link name prompt */}
            <AnimatePresence>
                {needsName && (
                    <motion.div
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/40 flex items-center justify-center px-4 z-50"
                    >
                        <motion.form
                            onSubmit={submitName}
                            initial={{ scale: 0.9, y: 10 }} animate={{ scale: 1, y: 0 }}
                            className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl"
                        >
                            <h2 className="text-xl font-bold text-center text-rope-red mb-1">Join the match</h2>
                            <p className="text-xs text-center text-slate-500 mb-4">Room code: <b>{code}</b></p>
                            <input
                                autoFocus value={pendingName} onChange={e => setPendingName(e.target.value)}
                                maxLength={20} placeholder="Your name"
                                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-rope-blue"
                            />
                            <button
                                type="submit" disabled={pendingName.trim().length < 2}
                                className="mt-4 w-full rounded-xl bg-rope-blue text-white font-semibold py-3 disabled:opacity-50"
                            >
                                Enter room
                            </button>
                        </motion.form>
                    </motion.div>
                )}
            </AnimatePresence>
        </main>
    );
}