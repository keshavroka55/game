"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { getSocket } from "@/lib/socket";
import Link from "next/link";


export default function LandingPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"create" | "join" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { getSocket().connect(); }, []);

  const nameOk = name.trim().length >= 2;

  function createRoom() {
    if (!nameOk) return;
    setBusy("create"); setError(null);
    const socket = getSocket();
    socket.emit("create_room", { name: name.trim() }, (res: any) => {
      setBusy(null);
      if (!res?.ok) return setError(res?.error ?? "Could not create room");
      sessionStorage.setItem("gk:name", name.trim());
      router.push(`/room/${res.code}`);
    });
  }

  function joinRoom() {
    if (!nameOk || code.trim().length < 4) return;
    setBusy("join"); setError(null);
    const socket = getSocket();
    socket.emit("join_room", { code: code.trim().toUpperCase(), name: name.trim() }, (res: any) => {
      setBusy(null);
      if (!res?.ok) return setError(res?.error ?? "Could not join room");
      sessionStorage.setItem("gk:name", name.trim());
      router.push(`/room/${res.code}`);
    });
  }

  return (
    <main className="min-h-svh flex items-center justify-center px-4 py-8 bg-gradient-to-b from-sky to-sand">
      <motion.div
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}
        className="w-full max-w-md bg-white rounded-3xl shadow-xl p-6 sm:p-8"
      >
        <h1 className="text-3xl sm:text-4xl font-bold text-center text-rope-red">GK Tug of War</h1>
        <p className="text-center text-slate-500 mt-1 mb-6 text-sm">1v1 General Knowledge Battle</p>

        <label className="block text-sm font-semibold mb-1">Your name</label>
        <input
          value={name} onChange={e => setName(e.target.value)} maxLength={20}
          placeholder="e.g. Aarav"
          className="w-full rounded-xl border border-slate-200 px-4 py-3 text-base outline-none focus:border-rope-red"
        />

        <button
          onClick={createRoom} disabled={!nameOk || busy !== null}
          className="mt-4 w-full rounded-xl bg-rope-red text-white font-semibold py-3 active:scale-[.98] transition disabled:opacity-50"
        >
          {busy === "create" ? "Creating…" : "Create Room"}
        </button>

        <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
          <div className="flex-1 h-px bg-slate-200" /> OR <div className="flex-1 h-px bg-slate-200" />
        </div>

        <label className="block text-sm font-semibold mb-1">Room code</label>
        <input
          value={code} onChange={e => setCode(e.target.value.toUpperCase())} maxLength={6}
          placeholder="ABC12"
          className="w-full rounded-xl border border-slate-200 px-4 py-3 text-base tracking-widest uppercase outline-none focus:border-rope-blue"
        />
        <button
          onClick={joinRoom} disabled={!nameOk || code.trim().length < 4 || busy !== null}
          className="mt-4 w-full rounded-xl bg-rope-blue text-white font-semibold py-3 active:scale-[.98] transition disabled:opacity-50"
        >
          {busy === "join" ? "Joining…" : "Join Room"}
        </button>


        <div className="mt-6 pt-5 border-t border-slate-100 text-center">
          <p className="text-xs text-slate-500 mb-2">Want to try solo first?</p>
          <Link
            href="/practice"
            className="inline-block text-sm font-semibold text-rope-blue underline-offset-4 hover:underline"
          >
            Practice vs Bot →
          </Link>
        </div>

        {error && <p className="mt-4 text-center text-sm text-red-600">{error}</p>}
      </motion.div>
    </main>
  );
}