import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { Server } from "socket.io";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { questions: ALL_QUESTIONS } = require("../data/questions.json") as {
  questions: {
    id: number;
    question: string;
    options: string[];
    correctAnswer: string;
    category: string;
    difficulty: string;
    explanation: string;
  }[];
};

/* ---------- types ---------- */
type Side = "A" | "B";
type Phase = "waiting" | "playing" | "finished";

interface Player { id: string; name: string; ready: boolean }
interface GameState {
  questions: typeof ALL_QUESTIONS;
  currentIndex: number;
  ropePosition: number;
  scores: { A: number; B: number };
  submissions: Map<string, string>; // socketId → answer
  timer: NodeJS.Timeout | null;
}
interface Room {
  code: string;
  players: Player[];
  phase: Phase;
  game: GameState | null;
}

const rooms = new Map<string, Room>();
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/* ---------- constants ---------- */
const TOTAL_QUESTIONS = 10;
const QUESTION_TIME_MS = 15_000;
const REVEAL_DURATION_MS = 3_000;

/* ---------- helpers ---------- */
function generateCode(len = 5) {
  const buf = randomBytes(len);
  let s = "";
  for (let i = 0; i < len; i++) s += CODE_ALPHABET[buf[i] % CODE_ALPHABET.length];
  return s;
}

function pickRandomQuestions(count: number) {
  const pool = [...ALL_QUESTIONS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

function publicRoom(r: Room) {
  return {
    code: r.code,
    phase: r.phase,
    players: r.players.map(p => ({ id: p.id, name: p.name, ready: p.ready })),
  };
}

function sideOf(room: Room, socketId: string): Side | null {
  const idx = room.players.findIndex(p => p.id === socketId);
  if (idx === 0) return "A";
  if (idx === 1) return "B";
  return null;
}

function clampRope(n: number) {
  return Math.max(-3, Math.min(3, n));
}

/* ---------- game flow ---------- */
function startGame(io: Server, room: Room) {
  const questions = pickRandomQuestions(TOTAL_QUESTIONS);
  room.phase = "playing";
  room.game = {
    questions,
    currentIndex: 0,
    ropePosition: 0,
    scores: { A: 0, B: 0 },
    submissions: new Map(),
    timer: null,
  };
  io.to(room.code).emit("room_update", publicRoom(room));
  io.to(room.code).emit("game_started", {
    total: TOTAL_QUESTIONS,
    ropePosition: 0,
    scores: room.game.scores,
  });
  startQuestion(io, room);
}

function startQuestion(io: Server, room: Room) {
  if (!room.game) return;
  const g = room.game;
  g.submissions.clear();

  const question = g.questions[g.currentIndex];
  io.to(room.code).emit("question_start", {
    question,
    index: g.currentIndex,
    timeLimit: QUESTION_TIME_MS / 1000,
    startedAt: Date.now(),
  });

  g.timer = setTimeout(() => {
    revealQuestion(io, room);
  }, QUESTION_TIME_MS);
}

function revealQuestion(io: Server, room: Room) {
  if (!room.game) return;
  const g = room.game;
  if (g.timer) { clearTimeout(g.timer); g.timer = null; }

  const a = room.players[0];
  const b = room.players[1];
  const question = g.questions[g.currentIndex];
  const aAnswer = a ? g.submissions.get(a.id) : undefined;
  const bAnswer = b ? g.submissions.get(b.id) : undefined;
  const aCorrect = aAnswer === question.correctAnswer;
  const bCorrect = bAnswer === question.correctAnswer;
  const delta = (aCorrect ? 1 : 0) + (bCorrect ? -1 : 0);

  const prevRope = g.ropePosition;
  g.ropePosition = clampRope(prevRope + delta);
  if (aCorrect) g.scores.A++;
  if (bCorrect) g.scores.B++;

  io.to(room.code).emit("question_result", {
    correctAnswer: question.correctAnswer,
    explanation: question.explanation,
    aCorrect,
    bCorrect,
    delta,
    prevRopePosition: prevRope,
    newRopePosition: g.ropePosition,
    scores: g.scores,
  });

  setTimeout(() => {
    if (!room.game) return;
    const last = room.game.currentIndex + 1 >= TOTAL_QUESTIONS;
    if (last) endGame(io, room);
    else { room.game.currentIndex++; startQuestion(io, room); }
  }, REVEAL_DURATION_MS);
}

function endGame(io: Server, room: Room) {
  if (!room.game) return;
  room.phase = "finished";
  const { ropePosition, scores } = room.game;
  const winner: Side | "DRAW" =
    ropePosition > 0 ? "A" : ropePosition < 0 ? "B" : "DRAW";

  io.to(room.code).emit("game_over", {
    winner,
    finalRopePosition: ropePosition,
    scores,
  });
  io.to(room.code).emit("room_update", publicRoom(room));
}

/* ---------- socket server ---------- */
const PORT = Number(process.env.SOCKET_PORT ?? 3001);
const httpServer = createServer();
const io = new Server(httpServer, {
  cors: { origin: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000" },
});

io.on("connection", socket => {
  socket.on("create_room", ({ name }: { name: string }, cb) => {
    const code = generateCode();
    const room: Room = {
      code,
      phase: "waiting",
      players: [{ id: socket.id, name: String(name).trim().slice(0, 20), ready: false }],
      game: null,
    };
    rooms.set(code, room);
    socket.join(code);
    io.to(code).emit("room_update", publicRoom(room));
    cb?.({ ok: true, code, playerId: socket.id, room: publicRoom(room) });
  });

  socket.on("join_room", ({ code, name }: { code: string; name: string }, cb) => {
    const room = rooms.get(String(code).toUpperCase());
    if (!room) return cb?.({ ok: false, error: "Room not found" });

    if (room.players.some(p => p.id === socket.id)) {
      return cb?.({ ok: false, error: "Already joined", playerId: socket.id, room: publicRoom(room) });
    }
    if (room.players.length >= 2) return cb?.({ ok: false, error: "Room is full" });
    if (room.phase !== "waiting") return cb?.({ ok: false, error: "Match already in progress" });

    room.players.push({ id: socket.id, name: String(name).trim().slice(0, 20), ready: false });
    socket.join(room.code);
    io.to(room.code).emit("room_update", publicRoom(room));
    cb?.({ ok: true, code: room.code, playerId: socket.id, room: publicRoom(room) });
  });

  socket.on("player_ready", ({ code, ready }: { code: string; ready: boolean }, cb) => {
    const room = rooms.get(code);
    const me = room?.players.find(p => p.id === socket.id);
    if (!room || !me || room.phase !== "waiting") return cb?.({ ok: false });
    me.ready = Boolean(ready);
    io.to(room.code).emit("room_update", publicRoom(room));
    cb?.({ ok: true });
  });

  socket.on("start_game", ({ code }: { code: string }, cb) => {
    const room = rooms.get(code);
    if (!room) return cb?.({ ok: false, error: "Room not found" });
    if (room.players.length !== 2) return cb?.({ ok: false, error: "Need 2 players" });
    if (!room.players.every(p => p.ready)) return cb?.({ ok: false, error: "Not all ready" });
    if (room.phase !== "waiting") return cb?.({ ok: false, error: "Already started" });
    startGame(io, room);
    cb?.({ ok: true });
  });

  socket.on("submit_answer", ({ code, answer }: { code: string; answer: string }, cb) => {
    const room = rooms.get(code);
    if (!room || !room.game || room.phase !== "playing") return cb?.({ ok: false });
    if (!sideOf(room, socket.id)) return cb?.({ ok: false });
    if (room.game.submissions.has(socket.id)) return cb?.({ ok: false, error: "Already submitted" });

    room.game.submissions.set(socket.id, String(answer));
    io.to(room.code).emit("opponent_answered", { playerId: socket.id });
    cb?.({ ok: true });

    if (room.game.submissions.size === 2) {
      revealQuestion(io, room);
    }
  });

  socket.on("play_again", ({ code }: { code: string }, cb) => {
    const room = rooms.get(code);
    if (!room || room.phase !== "finished") return cb?.({ ok: false });
    if (room.game?.timer) { clearTimeout(room.game.timer); room.game.timer = null; }
    room.phase = "waiting";
    room.game = null;
    room.players.forEach(p => (p.ready = false));
    io.to(room.code).emit("room_update", publicRoom(room));
    cb?.({ ok: true });
  });

  socket.on("disconnect", () => {
    for (const room of rooms.values()) {
      const idx = room.players.findIndex(p => p.id === socket.id);
      if (idx === -1) continue;

      // In-game: end the match immediately
      if (room.phase === "playing" && room.game) {
        if (room.game.timer) { clearTimeout(room.game.timer); room.game.timer = null; }
        room.phase = "finished";
        const { ropePosition, scores } = room.game;
        const remaining = room.players.find((_, i) => i !== idx);
        const winner: Side | "DRAW" = remaining
          ? (room.players[0]?.id === remaining.id ? "A" : "B")
          : "DRAW";
        io.to(room.code).emit("game_over", {
          winner,
          finalRopePosition: ropePosition,
          scores,
          reason: "disconnect",
        });
        io.to(room.code).emit("room_update", publicRoom(room));
        // Remove the disconnected player but keep the room for the other
        room.players.splice(idx, 1);
      } else {
        room.players.splice(idx, 1);
        if (room.players.length === 0) rooms.delete(room.code);
        else io.to(room.code).emit("room_update", publicRoom(room));
      }
      break;
    }
  });
});

httpServer.listen(PORT, () => console.log(`⚡ socket server on http://localhost:${PORT}`));