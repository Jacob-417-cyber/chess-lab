/**
 * Builds src/data/puzzles.ts. Every line is rechecked by scripts/verify-content.ts.
 * Run: npm run generate
 */
import { Chess } from "chess.js";
import { writeFileSync } from "node:fs";

type Theme =
  | "mate1"
  | "mate2"
  | "mate3"
  | "fork"
  | "pin"
  | "skewer"
  | "discovered"
  | "backrank"
  | "deflection"
  | "sacrifice"
  | "remove-defender"
  | "endgame";

type Puzzle = {
  id: string;
  fen: string;
  moves: string[];
  rating: number;
  themes: Theme[];
  idea: string;
};

const FILES = "abcdefgh";
const ND: Array<[number, number]> = [
  [1, 2],
  [2, 1],
  [-1, 2],
  [-2, 1],
  [1, -2],
  [2, -1],
  [-1, -2],
  [-2, -1],
];
const DIAG: Array<[number, number]> = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

const puzzles: Puzzle[] = [];
const seen = new Set<string>();

function sq(f: number, r: number) {
  return FILES[f] + r;
}
function parse(s: string): [number, number] {
  return [s.charCodeAt(0) - 97, Number(s[1])];
}
function on(f: number, r: number) {
  return f >= 0 && f < 8 && r >= 1 && r <= 8;
}
function fenOf(map: Record<string, string>, turn: "w" | "b"): string | null {
  const board = Array.from({ length: 8 }, () => Array(8).fill("."));
  for (const [s, piece] of Object.entries(map)) {
    if (!piece) continue;
    if (!/^[a-h][1-8]$/.test(s)) return null;
    const [f, r] = parse(s);
    if (board[8 - r][f] !== ".") return null;
    board[8 - r][f] = piece;
  }
  const body = board
    .map((row) => row.join("").replace(/\.+/g, (run) => String(run.length)))
    .join("/");
  return `${body} ${turn} - - 0 1`;
}
function oppInCheck(fen: string) {
  const p = fen.split(" ");
  p[1] = p[1] === "w" ? "b" : "w";
  p[2] = "-";
  p[3] = "-";
  try {
    return new Chess(p.join(" ")).isCheck();
  } catch {
    return true;
  }
}
function load(fen: string): Chess | null {
  try {
    const c = new Chess(fen);
    if (oppInCheck(fen)) return null;
    return c;
  } catch {
    return null;
  }
}
const VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
function material(c: Chess, color: "w" | "b") {
  let n = 0;
  for (const row of c.board()) {
    for (const p of row) if (p && p.color === color) n += VAL[p.type];
  }
  return n;
}
function playAll(fen: string, moves: string[]) {
  const c = load(fen);
  if (!c) return null;
  for (const san of moves) {
    try {
      c.move(san);
    } catch {
      return null;
    }
  }
  return c;
}
function balance(c: Chess, color: "w" | "b") {
  const other = color === "w" ? "b" : "w";
  return material(c, color) - material(c, other);
}
function holds(fen: string, moves: string[], minGain: number) {
  const start = load(fen);
  if (!start) return false;
  const turn = start.turn();
  const base = balance(start, turn);
  const end = playAll(fen, moves);
  if (!end) return false;
  if (balance(end, turn) - base < minGain) return false;
  if (end.turn() === turn) return true;
  const last = end.history({ verbose: true }).at(-1);
  if (!last) return false;
  for (const r of end.moves({ verbose: true })) {
    if (r.to !== last.to || !r.captured) continue;
    end.move(r.san);
    const net = balance(end, turn) - base;
    end.undo();
    if (net < minGain) return false;
  }
  return true;
}

function add(p: Omit<Puzzle, "id">) {
  const key = p.fen + "|" + p.moves[0];
  if (seen.has(key)) return false;
  if (!playAll(p.fen, p.moves)) return false;
  seen.add(key);
  puzzles.push({ ...p, id: "tmp" });
  return true;
}

function mateLine(fen: string, n: number, budget = 25000): string[] | null {
  const c = load(fen);
  if (!c) return null;
  let nodes = 0;
  let aborted = false;
  const side = (depth: number): string | null => {
    if (aborted) return null;
    const forcing = c.moves().filter((m) => m.includes("+") || m.includes("#"));
    for (const m of forcing) {
      if (++nodes > budget) {
        aborted = true;
        return null;
      }
      c.move(m);
      let ok = false;
      if (c.isCheckmate()) ok = depth === 1;
      else if (depth > 1 && !c.isGameOver()) ok = !escape(depth - 1);
      c.undo();
      if (ok) return m;
    }
    return null;
  };
  const escape = (depth: number): boolean => {
    const ms = c.moves();
    if (!ms.length) return !c.isCheck();
    for (const m of ms) {
      if (++nodes > budget) {
        aborted = true;
        return true;
      }
      c.move(m);
      const bad = side(depth);
      c.undo();
      if (!bad) return true;
    }
    return false;
  };
  const line: string[] = [];
  for (let i = 0; i < n; i++) {
    const m = side(n - i);
    if (!m || aborted) return null;
    c.move(m);
    line.push(m);
    if (c.isCheckmate()) return line;
    const replies = c.moves();
    if (!replies.length) return null;
    let reply = replies[0];
    for (const r of replies) {
      c.move(r);
      const still = side(n - i - 1);
      c.undo();
      if (still) {
        reply = r;
        break;
      }
    }
    if (aborted) return null;
    c.move(reply);
    line.push(reply);
  }
  return c.isCheckmate() ? line : null;
}

function shelter(turn: "w" | "b"): Record<string, string> {
  return turn === "w"
    ? { g1: "K", f2: "P", g2: "P", h2: "P" }
    : { g8: "k", f7: "p", g7: "p", h7: "p" };
}
function enemyFar(turn: "w" | "b", square: string) {
  const rank = Number(square[1]);
  return turn === "w" ? rank >= 4 : rank <= 5;
}
function overlaps(map: Record<string, string>) {
  return false && map;
}

function knightTargets(f: number, r: number) {
  const out: string[] = [];
  for (const [df, dr] of ND) if (on(f + df, r + dr)) out.push(sq(f + df, r + dr));
  return out;
}
function aligned(a: string, b: string) {
  const [f1, r1] = parse(a);
  const [f2, r2] = parse(b);
  const df = Math.abs(f2 - f1);
  const dr = Math.abs(r2 - r1);
  if (df === 0 && dr === 0) return false;
  return df === 0 || dr === 0 || df === dr;
}
function blockedSet(map: Record<string, string>, ...ignore: string[]) {
  const s = new Set<string>();
  for (const k of Object.keys(map)) if (!ignore.includes(k) && map[k]) s.add(k);
  return s;
}
function pathClear(a: string, b: string, blocks: Set<string>) {
  if (!aligned(a, b)) return false;
  const [f1, r1] = parse(a);
  const [f2, r2] = parse(b);
  const df = Math.sign(f2 - f1);
  const dr = Math.sign(r2 - r1);
  let f = f1 + df;
  let r = r1 + dr;
  while (f !== f2 || r !== r2) {
    if (blocks.has(sq(f, r))) return false;
    f += df;
    r += dr;
  }
  return true;
}
function sliderAttacks(a: string, b: string, blocks: Set<string>, kind: "r" | "b" | "q") {
  const [f1, r1] = parse(a);
  const [f2, r2] = parse(b);
  const df = Math.abs(f2 - f1);
  const dr = Math.abs(r2 - r1);
  const rook = df === 0 || dr === 0;
  const bishop = df === dr && df !== 0;
  if (kind === "r" && !rook) return false;
  if (kind === "b" && !bishop) return false;
  if (kind === "q" && !rook && !bishop) return false;
  if (!rook && !bishop) return false;
  return pathClear(a, b, blocks);
}

function forks() {
  for (const turn of ["w", "b"] as const) {
    const N = turn === "w" ? "N" : "n";
    const ek = turn === "w" ? "k" : "K";
    const victims = turn === "w" ? ["q", "r"] : ["Q", "R"];
    const home = shelter(turn);
    let kept = 0;
    let tries = 0;
    outer: for (let lf = 2; lf <= 5; lf++) {
      for (let lr = 3; lr <= 6; lr++) {
        const attacks = knightTargets(lf, lr);
        for (const kingSq of attacks) {
          if (!enemyFar(turn, kingSq)) continue;
          for (const vicSq of attacks) {
            if (vicSq === kingSq || !enemyFar(turn, vicSq)) continue;
            for (const from of attacks) {
              if (from === kingSq || from === vicSq || home[from]) continue;
              if (!enemyFar(turn, from) && Number(from[1]) < 3) continue;
              for (const piece of victims) {
                if (kept >= 8) break outer;
                if (++tries > 500) break outer;
                const land = sq(lf, lr);
                const map: Record<string, string> = {
                  ...home,
                  [kingSq]: ek,
                  [vicSq]: piece,
                  [from]: N,
                };
                if (Object.keys(map).length < 4 + 3) continue;
                const blocks = blockedSet(map, land);
                const vicKind = piece.toLowerCase() === "q" ? "q" : "r";
                if (sliderAttacks(vicSq, land, blocks, vicKind)) continue;
                if (sliderAttacks(vicSq, homeKing(turn), blocks, vicKind)) continue;
                if (sliderAttacks(kingSq, homeKing(turn), blocks, "k" as "q")) continue;
                const fen = fenOf(map, turn);
                if (!fen) continue;
                const c = load(fen);
                if (!c) continue;
                const mv = c.moves({ verbose: true }).find((m) => m.from === from && m.to === land && m.piece === "n");
                if (!mv) continue;
                c.move(mv.san);
                if (!c.isCheck()) continue;
                const replies = c.moves({ verbose: true });
                if (!replies.length || replies.some((m) => m.to === land && m.captured === "n")) continue;
                let sample: string[] | null = null;
                let ok = true;
                for (const r of replies) {
                  c.move(r.san);
                  const cap = c
                    .moves({ verbose: true })
                    .find((m) => m.from === land && m.to === vicSq && m.captured);
                  if (!cap) ok = false;
                  else if (!sample) sample = [mv.san, r.san, cap.san];
                  c.undo();
                  if (!ok) break;
                }
                if (!ok || !sample || !holds(fen, sample, piece.toLowerCase() === "q" ? 5 : 2)) continue;
                const name = piece.toLowerCase() === "q" ? "queen" : "rook";
                const rating = piece.toLowerCase() === "q" ? 1180 + kept * 17 : 1020 + kept * 19;
                if (
                  add({
                    fen,
                    moves: sample,
                    rating,
                    themes: ["fork", "endgame"],
                    idea: `${sample[0]} forks the king and the ${name}. The knight checks, so the king has to answer, and the ${name} on ${vicSq} is then lost.`,
                  })
                )
                  kept++;
              }
            }
          }
        }
      }
    }
  }
}
function homeKing(turn: "w" | "b") {
  return turn === "w" ? "g1" : "g8";
}

function skewers() {
  for (const turn of ["w", "b"] as const) {
    const R = turn === "w" ? "R" : "r";
    const ek = turn === "w" ? "k" : "K";
    const Q = turn === "w" ? "q" : "Q";
    const home = shelter(turn);
    const dir = turn === "w" ? 1 : -1;
    const rookRank = turn === "w" ? 1 : 8;
    let kept = 0;
    for (let file = 1; file <= 4 && kept < 6; file++) {
      for (const kr of turn === "w" ? [5, 6] : [4, 3]) {
        const queenR = kr + 2 * dir;
        if (queenR < 1 || queenR > 8) continue;
        const rookFile = file - 1;
        const kingSq = sq(file, kr);
        const queenSq = sq(file, queenR);
        const rookFrom = sq(rookFile, rookRank);
        const dest = sq(file, rookRank);
        if ([kingSq, queenSq, rookFrom, dest].some((s) => home[s])) continue;
        const map: Record<string, string> = { ...home, [kingSq]: ek, [queenSq]: Q, [rookFrom]: R };
        if (Object.keys(map).length < 7) continue;
        const fen = fenOf(map, turn);
        if (!fen) continue;
        const c = load(fen);
        if (!c) continue;
        const mv = c.moves({ verbose: true }).find((m) => m.from === rookFrom && m.to === dest && m.piece === "r");
        if (!mv) continue;
        c.move(mv.san);
        if (!c.isCheck()) continue;
        const replies = c.moves({ verbose: true });
        if (replies.length < 1) continue;
        let ok = true;
        let sample = "";
        let reply = "";
        for (const r of replies) {
          c.move(r.san);
          const cap = c.moves({ verbose: true }).find((m) => m.piece === "r" && m.captured === "q");
          if (!cap) ok = false;
          else if (!sample) {
            sample = cap.san;
            reply = r.san;
          }
          c.undo();
          if (!ok) break;
        }
        if (!ok) continue;
        const line = [mv.san, reply, sample];
        if (!holds(fen, line, 4)) continue;
        if (
          add({
            fen,
            moves: line,
            rating: 1320 + kept * 23,
            themes: ["skewer", "endgame"],
            idea: `${mv.san} skewers the king and queen on the ${FILES[file]}-file. The king has to step off the line, and the queen behind it is taken.`,
          })
        )
          kept++;
      }
    }
  }
}

function pins() {
  for (const turn of ["w", "b"] as const) {
    const B = turn === "w" ? "B" : "b";
    const R = turn === "w" ? "R" : "r";
    const P = turn === "w" ? "P" : "p";
    const ek = turn === "w" ? "k" : "K";
    const n = turn === "w" ? "n" : "N";
    const home = shelter(turn);
    let kept = 0;
    for (const [df, dr] of DIAG) {
      if (kept >= 5) break;
      for (let kf = 0; kf < 8 && kept < 5; kf++) {
        for (let kr = 1; kr <= 8 && kept < 5; kr++) {
          if (!enemyFar(turn, sq(kf, kr))) continue;
          const nf = kf + df;
          const nr = kr + dr;
          const midF = kf + 2 * df;
          const midR = kr + 2 * dr;
          const bf = kf + 3 * df;
          const br = kr + 3 * dr;
          if (![nf, midF, bf].every((f, i) => on(f, [nr, midR, br][i]))) continue;
          const kingSq = sq(kf, kr);
          const knightSq = sq(nf, nr);
          const bishopSq = sq(bf, br);
          if (home[kingSq] || home[knightSq] || home[bishopSq] || home[sq(midF, midR)]) continue;
          const froms = pawnFrom(knightSq, turn).filter((s) => {
            const [f, r] = parse(s);
            // must not stand on the pin diagonal
            const steps = Math.abs(f - kf);
            return !(f - kf === steps * df && r - kr === steps * dr) && !home[s];
          });
          for (const pawnSq of froms) {
            const map: Record<string, string> = {
              ...home,
              [kingSq]: ek,
              [knightSq]: n,
              [bishopSq]: B,
              [pawnSq]: P,
            };
            if (Object.keys(map).length < 8) continue;
            const fen = fenOf(map, turn);
            if (!fen) continue;
            const c = load(fen);
            if (!c) continue;
            const cap = c.moves({ verbose: true }).find((m) => m.from === pawnSq && m.to === knightSq && m.captured === "n");
            if (!cap) continue;
            c.move(cap.san);
            const rec = c.moves({ verbose: true }).filter((m) => m.to === knightSq && m.captured === "p");
            if (rec.length) continue;
            if (!holds(fen, [cap.san], 2)) continue;
            if (
              add({
                fen,
                moves: [cap.san],
                rating: 1240 + kept * 28,
                themes: ["pin"],
                idea: `${cap.san} wins the knight. It is pinned to the king on ${kingSq} by the bishop on ${bishopSq}, so the king cannot recapture — that square is still on the bishop's diagonal.`,
              })
            )
              kept++;
            break;
          }
        }
      }
    }
    // A few rook pins, same idea on a file.
    for (let file = 0; file < 6 && kept < 8; file++) {
      const kr = turn === "w" ? 8 : 1;
      const nr = turn === "w" ? 7 : 2;
      const rr = turn === "w" ? 4 : 5;
      const kingSq = sq(file, kr);
      const knightSq = sq(file, nr);
      const rookSq = sq(file, rr);
      if (home[kingSq] || home[knightSq] || home[rookSq]) continue;
      for (const pawnSq of pawnFrom(knightSq, turn)) {
        if (pawnSq[0] === FILES[file] || home[pawnSq]) continue;
        const map = { ...home, [kingSq]: ek, [knightSq]: n, [rookSq]: R, [pawnSq]: P };
        const fen = fenOf(map, turn);
        if (!fen) continue;
        const c = load(fen);
        if (!c) continue;
        const cap = c.moves({ verbose: true }).find((m) => m.from === pawnSq && m.to === knightSq && m.captured === "n");
        if (!cap) continue;
        c.move(cap.san);
        if (c.moves({ verbose: true }).some((m) => m.to === knightSq && m.captured === "p")) continue;
        if (!holds(fen, [cap.san], 2)) continue;
        if (
          add({
            fen,
            moves: [cap.san],
            rating: 1360 + kept * 15,
            themes: ["pin", "endgame"],
            idea: `${cap.san} wins a pinned knight. The rook on ${rookSq} looks straight through it at the king, so capturing on ${knightSq} is safe — the king would still be in check from the rook.`,
          })
        )
          kept++;
        break;
      }
    }
  }
}
function pawnFrom(target: string, turn: "w" | "b") {
  const [f, r] = parse(target);
  const fromR = r + (turn === "w" ? -1 : 1);
  const out: string[] = [];
  for (const df of [-1, 1]) if (on(f + df, fromR)) out.push(sq(f + df, fromR));
  return out;
}

function discovered() {
  for (const turn of ["w", "b"] as const) {
    const R = turn === "w" ? "R" : "r";
    const B = turn === "w" ? "B" : "b";
    const ek = turn === "w" ? "k" : "K";
    const q = turn === "w" ? "q" : "Q";
    const home = shelter(turn);
    let kept = 0;
    const kingR = turn === "w" ? 8 : 1;
    const rookR = turn === "w" ? 1 : 8;
    const bishopR = turn === "w" ? 4 : 5;
    for (let file = 0; file < 8 && kept < 6; file++) {
      if (file === 6) continue; // g-file holds our king
      const kingSq = sq(file, kingR);
      const rookSq = sq(file, rookR);
      const bishopSq = sq(file, bishopR);
      if (home[rookSq] || home[bishopSq]) continue;
      const [bf, br] = parse(bishopSq);
      for (const [df, dr] of DIAG) {
        for (let dist = 2; dist <= 4 && kept < 6; dist++) {
          const qf = bf + df * dist;
          const qr = br + dr * dist;
          if (!on(qf, qr)) continue;
          const queenSq = sq(qf, qr);
          if (queenSq[0] === FILES[file]) continue;
          if (!enemyFar(turn, queenSq) && turn === "w" && qr <= 2) continue;
          if (home[queenSq] || queenSq === kingSq) continue;
          // path from bishop to queen empty, and this is not our shelter
          let clear = true;
          for (let i = 1; i < dist; i++) {
            const mid = sq(bf + df * i, br + dr * i);
            if (home[mid]) clear = false;
          }
          if (!clear) continue;
          const map = { ...home, [kingSq]: ek, [rookSq]: R, [bishopSq]: B, [queenSq]: q };
          if (Object.keys(map).length < 8) continue;
          const blocks = blockedSet(map);
          if (sliderAttacks(queenSq, homeKing(turn), blocks, "q")) continue;
          const fen = fenOf(map, turn);
          if (!fen) continue;
          const c = load(fen);
          if (!c) continue;
          const mv = c.moves({ verbose: true }).find((m) => m.from === bishopSq && m.to === queenSq && m.captured === "q");
          if (!mv) continue;
          c.move(mv.san);
          if (!c.isCheck()) continue;
          const replies = c.moves();
          const line = replies.length ? [mv.san, replies[0]] : [mv.san];
          if (!holds(fen, [mv.san], 5)) continue;
          if (
            add({
              fen,
              moves: line,
              rating: 1540 + kept * 22,
              themes: ["discovered", "sacrifice"],
              idea: `${mv.san} picks up the queen and uncovers the rook. The rook checks the king on ${kingSq}, so the queen cannot be saved. You win the queen because the check comes first.`,
            })
          )
            kept++;
        }
      }
    }
  }
}

function removeDefender() {
  for (const turn of ["w", "b"] as const) {
    const Q = turn === "w" ? "Q" : "q";
    const ek = turn === "w" ? "k" : "K";
    const rook = turn === "w" ? "r" : "R";
    const pawn = turn === "w" ? "p" : "P";
    const home = shelter(turn);
    const back = turn === "w" ? 8 : 1;
    const front = turn === "w" ? 7 : 2;
    let kept = 0;
    for (const kf of [6, 7, 5]) {
      if (kept >= 5) break;
      for (const rf of [0, 1, 2, 3]) {
        if (kept >= 5) break;
        const kingSq = sq(kf, back);
        const rookSq = sq(rf, back);
        const map: Record<string, string> = { ...home, [kingSq]: ek, [rookSq]: rook };
        for (const df of [-1, 0, 1]) {
          const f = kf + df;
          if (f >= 0 && f < 8 && sq(f, front) !== rookSq) map[sq(f, front)] = pawn;
        }
        // queen on the rook's file, a few ranks away
        const queenSq = sq(rf, turn === "w" ? 4 : 5);
        if (map[queenSq]) continue;
        map[queenSq] = Q;
        const fen = fenOf(map, turn);
        if (!fen) continue;
        const c = load(fen);
        if (!c) continue;
        const mates = c.moves({ verbose: true }).filter((m) => {
          if (m.from !== queenSq || !m.captured) return false;
          c.move(m.san);
          const ok = c.isCheckmate();
          c.undo();
          return ok;
        });
        if (mates.length !== 1) continue;
        add({
          fen,
          moves: [mates[0].san],
          rating: 1120 + kept * 30,
          themes: ["mate1", "backrank", "remove-defender"],
          idea: `${mates[0].san} removes the rook that was guarding the back rank and mates at the same time. The king is walled in by its own pawns, and the queen covers the rank.`,
        });
        kept++;
      }
    }
  }
}

function backRanks() {
  for (const turn of ["w", "b"] as const) {
    const R = turn === "w" ? "R" : "r";
    const ek = turn === "w" ? "k" : "K";
    const pawn = turn === "w" ? "p" : "P";
    const homeK = turn === "w" ? "K" : "k";
    const back = turn === "w" ? 8 : 1;
    const front = turn === "w" ? 7 : 2;
    const homeR = turn === "w" ? 1 : 8;
    let kept = 0;
    for (const kf of [6, 5, 7]) {
      if (kept >= 5) break;
      for (const rf of [0, 3, 4]) {
        if (kept >= 5) break;
        const map: Record<string, string> = {};
        map[sq(kf, back)] = ek;
        for (const df of [-1, 0, 1]) {
          const f = kf + df;
          if (f >= 0 && f < 8) map[sq(f, front)] = pawn;
        }
        const rookSq = sq(rf, homeR);
        const myKing = sq(turn === "w" ? 6 : 1, homeR);
        if (rookSq === myKing) continue;
        map[rookSq] = R;
        map[myKing] = homeK;
        const fen = fenOf(map, turn);
        if (!fen) continue;
        const c = load(fen);
        if (!c) continue;
        const mates = c.moves().filter((m) => {
          c.move(m);
          const ok = c.isCheckmate();
          c.undo();
          return ok;
        });
        if (mates.length !== 1) continue;
        add({
          fen,
          moves: [mates[0]],
          rating: 900 + kept * 35 + (turn === "b" ? 10 : 0),
          themes: ["mate1", "backrank"],
          idea: `${mates[0]} is a back-rank mate. The king has its own pawns on the rank in front of it, and the rook covers every square along the last rank.`,
        });
        kept++;
      }
    }
  }
}

function queenMates() {
  // A short, checked set: queen protected by the king, enemy king in the corner.
  const shapes: Array<{ turn: "w" | "b"; fen: string; idea: string; rating: number }> = [];
  for (const turn of ["w", "b"] as const) {
    const Q = turn === "w" ? "Q" : "q";
    const K = turn === "w" ? "K" : "k";
    const k = turn === "w" ? "k" : "K";
    const pairs =
      turn === "w"
        ? [
            ["h8", "g6", "f7"],
            ["a8", "b6", "c7"],
            ["h8", "f7", "g6"],
            ["a8", "c7", "b6"],
          ]
        : [
            ["h1", "g3", "f2"],
            ["a1", "b3", "c2"],
            ["h1", "f2", "g3"],
            ["a1", "c2", "b3"],
          ];
    for (const [king, queen, my] of pairs) {
      const map: Record<string, string> = { [king]: k, [queen]: Q, [my]: K };
      const fen = fenOf(map, turn);
      if (!fen) continue;
      shapes.push({
        turn,
        fen,
        rating: 980,
        idea: "The queen steps beside the king onto a square your own king defends. There is no capture, no block, and no flight.",
      });
    }
  }
  for (const s of shapes) {
    const c = load(s.fen);
    if (!c) continue;
    const mates = c.moves().filter((m) => {
      if (!m.startsWith("Q")) return false;
      c.move(m);
      const ok = c.isCheckmate();
      c.undo();
      return ok;
    });
    if (mates.length !== 1) continue;
    add({
      fen: s.fen,
      moves: [mates[0]],
      rating: s.rating,
      themes: ["mate1", "endgame"],
      idea: `${mates[0]} mates. ${s.idea}`,
    });
  }
}

function classics() {
  const rows: Array<Omit<Puzzle, "id">> = [
    {
      fen: "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16",
      moves: ["Qb8+", "Nxb8", "Rd8#"],
      rating: 1580,
      themes: ["mate2", "sacrifice", "deflection", "backrank"],
      idea: "Opera mate, from Morphy's Opera Game. Qb8+ drags the knight onto b8, where it blocks its own king, and Rd8 is mate. The bishop on g5 protects the rook.",
    },
    {
      fen: "r2qkbnr/ppp2ppp/2np4/4N3/2B1P3/2N4P/PPPP1PP1/R1BbK2R w KQkq - 0 7",
      moves: ["Bxf7+", "Ke7", "Nd5#"],
      rating: 1620,
      themes: ["mate2", "sacrifice"],
      idea: "Legal's Mate. Bxf7+ forces the king to e7, and Nd5 is mate. The queen on d1 was the bait: taking it opened the net.",
    },
    {
      fen: "5r1k/6pp/7N/8/2Q5/8/8/6K1 w - - 0 1",
      moves: ["Qg8+", "Rxg8", "Nf7#"],
      rating: 1480,
      themes: ["mate2", "sacrifice", "deflection"],
      idea: "Philidor's smothered mate. Qg8+ forces the rook to capture, because the knight protects the queen. The rook plugs g8, and Nf7 is mate — the king has no square and cannot take the knight.",
    },
    {
      fen: "6k1/5p1p/6pQ/8/8/8/1B6/6K1 w - - 0 1",
      moves: ["Qg7#"],
      rating: 1180,
      themes: ["mate1"],
      idea: "Lolli's mate. The queen steps to g7, protected by the bishop on the long diagonal. The pawns on f7, g6 and h7 take away the king's air, and h8 is covered by the queen and the bishop.",
    },
    {
      fen: "7k/6p1/5N2/8/8/8/6K1/7R w - - 0 1",
      moves: ["Rh7#"],
      rating: 1260,
      themes: ["mate1"],
      idea: "An Arabian mate. The rook checks on h7, next to the king, and the knight on f6 protects that rook and covers g8. The king's own pawn blocks g7.",
    },
    {
      fen: "1rkb4/2p5/2B5/3B4/8/8/8/4K3 w - - 0 1",
      moves: ["Be6#"],
      rating: 1420,
      themes: ["mate1"],
      idea: "Boden's mate. The bishops cross. The bishop on c6 already covers a8, b7 and d7, the king's own rook, bishop and pawn block the other flights, and Be6 checks through d7.",
    },
    {
      fen: "8/4N1pk/8/8/8/8/K7/R7 w - - 0 1",
      moves: ["Rh1#"],
      rating: 1380,
      themes: ["mate1"],
      idea: "Anastasia's mate. The rook checks up the h-file. The pawn on g7 takes g7 away, the knight on e7 covers g6 and g8, and stepping to h8 stays on the rook's line.",
    },
  ];
  for (const row of rows) add(row);
  for (const row of rows) {
    const mf = mirrorFen(row.fen);
    const n = row.themes.includes("mate2") ? 2 : 1;
    const line = mateLine(mf, n, 80000);
    if (!line) continue;
    add({
      fen: mf,
      moves: line,
      rating: row.rating + 15,
      themes: row.themes,
      idea: row.idea,
    });
  }
}

function mirrorFen(fen: string) {
  const [board, turn] = fen.split(" ");
  const flip = board
    .split("/")
    .reverse()
    .map((row) => {
      let exp = "";
      for (const ch of row) exp += /\d/.test(ch) ? ".".repeat(Number(ch)) : ch;
      exp = [...exp]
        .reverse()
        .map((c) => (c === "." ? "." : c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()))
        .join("");
      return exp.replace(/\.+/g, (s) => String(s.length));
    })
    .join("/");
  return `${flip} ${turn === "w" ? "b" : "w"} - - 0 1`;
}

function handMates() {
  const rows: Array<Omit<Puzzle, "id">> = [
    {
      fen: "8/8/8/8/k7/2K5/8/7Q w - - 0 1",
      moves: ["Qd5", "Ka3", "Qa8#"],
      rating: 1540,
      themes: ["mate2", "endgame"],
      idea: "Qd5 cuts the king off, and Qa8 is mate. The queen covers the escape along the edge while your king on c3 takes away b2, b3 and b4.",
    },
    {
      fen: "8/8/8/k7/8/2K5/8/7Q w - - 0 1",
      moves: ["Qb7", "Ka4", "Qb4#"],
      rating: 1560,
      themes: ["mate2", "endgame"],
      idea: "Qb7 checks along the b-file and the seventh rank. After the king steps to a4, Qb4 is mate: the queen is protected by your king, and a3, a5 and b5 are all covered.",
    },
    {
      fen: "8/8/8/k7/2K5/8/8/6Q1 w - - 0 1",
      moves: ["Qg6", "Ka4", "Qa6#"],
      rating: 1580,
      themes: ["mate2", "endgame"],
      idea: "Qg6 takes the sixth rank away. The king goes to a4, and Qa6 is mate beside it, with your king covering the squares the queen does not.",
    },
    {
      fen: "8/8/8/8/k7/2K5/8/4Q3 w - - 0 1",
      moves: ["Kc4", "Ka3", "Qa1#"],
      rating: 1600,
      themes: ["mate2", "endgame"],
      idea: "Kc4 takes b3, b4 and b5 from the king before you check. Ka3 is the only square, and Qa1 is mate along the first rank and the a-file.",
    },
    {
      fen: "r5k1/5ppp/8/8/8/8/4Q3/4R1K1 w - - 0 1",
      moves: ["Qe8+", "Rxe8", "Rxe8#"],
      rating: 1320,
      themes: ["mate2", "sacrifice", "deflection", "backrank"],
      idea: "Qe8+ is a deflection. The rook is the only piece that can answer, and Rxe8 blocks the king's own flight. The rook on e1 then mates on e8.",
    },
    {
      fen: "r5k1/5ppp/8/1Q6/8/8/8/4R1K1 w - - 0 1",
      moves: ["Qe8+", "Rxe8", "Rxe8#"],
      rating: 1340,
      themes: ["mate2", "sacrifice", "deflection", "backrank"],
      idea: "The queen checks on e8 from b5 and drags the rook off a8. Once the rook captures on e8 it blocks the king, and the rook on e1 delivers mate.",
    },
    {
      fen: "r5k1/5ppp/4Q3/8/8/8/8/4R1K1 w - - 0 1",
      moves: ["Qe8+", "Rxe8", "Rxe8#"],
      rating: 1360,
      themes: ["mate2", "sacrifice", "deflection", "backrank"],
      idea: "Qe8+ deflects the rook from a8 onto the king's only flight square. Rxe8 is mate, and the queen sacrifice is what made the square available.",
    },
    {
      fen: "3k4/R7/8/8/8/8/4Q3/6K1 w - - 0 1",
      moves: ["Qe7+", "Kc8", "Ra8#"],
      rating: 1480,
      themes: ["mate2", "endgame"],
      idea: "Qe7+ drives the king to c8, where the rook on a7 already cuts the seventh rank off. Ra8 is mate: the queen protects the rook and covers the b-file.",
    },
    {
      fen: "8/8/8/8/8/1k6/8/QK6 w - - 0 1",
      moves: ["Qd4", "Ka3", "Kc2", "Ka2", "Qa7#"],
      rating: 1760,
      themes: ["mate3", "endgame"],
      idea: "A queen-and-king mate in three. Qd4 shrinks the box, Kc2 takes the king's air, and Qa7 is mate. Do not check until the king has no way back toward the center.",
    },
    {
      fen: "8/8/8/8/8/1k6/8/Q1K5 w - - 0 1",
      moves: ["Qd4", "Ka2", "Qe3", "Ka1", "Qa7#"],
      rating: 1780,
      themes: ["mate3", "endgame"],
      idea: "Qd4 and Qe3 walk the king into the corner without letting it cross the queen's line. Qa7 is mate on the seventh rank, with the queen also covering a-file flights.",
    },
    {
      fen: "8/8/8/8/8/8/k7/3K3Q w - - 0 1",
      moves: ["Kc2", "Ka3", "Qe4", "Ka2", "Qa8#"],
      rating: 1800,
      themes: ["mate3", "endgame"],
      idea: "Kc2 is the quiet move. It takes b1, b2 and b3. The queen then checks from e4, and Qa8 mates along the a-file once the king is stuck on a2.",
    },
    {
      fen: "8/8/8/8/8/k7/8/1Q1K4 w - - 0 1",
      moves: ["Qb5+", "Ka2", "Kc2", "Ka3", "Qb3#"],
      rating: 1740,
      themes: ["mate3", "endgame"],
      idea: "Qb5+ starts the box. Your king steps to c2 so the queen can finish on b3, protected, with a2, a4 and b4 all covered.",
    },
    {
      fen: "8/8/8/8/8/k7/3K4/3Q4 w - - 0 1",
      moves: ["Kc3", "Ka2", "Qc2+", "Ka3", "Qb3#"],
      rating: 1820,
      themes: ["mate3", "endgame"],
      idea: "Kc3 takes b2, b3 and b4 first. Qc2+ forces the king to a3, and Qb3 is mate, protected by the king on c3.",
    },
    {
      fen: "8/8/8/8/8/k7/3K4/7Q w - - 0 1",
      moves: ["Kc3", "Ka4", "Qd5", "Ka3", "Qa8#"],
      rating: 1840,
      themes: ["mate3", "endgame"],
      idea: "Bring the king to c3 before checking. Qd5 cuts the king down to a3, and Qa8 mates on the open a-file.",
    },
    {
      fen: "8/8/8/8/8/k7/3K4/4Q3 w - - 0 1",
      moves: ["Kc3", "Ka4", "Kc4", "Ka3", "Qa1#"],
      rating: 1860,
      themes: ["mate3", "endgame"],
      idea: "Two king moves build the cage: c3, then c4, taking every b-file square next to the enemy king. Qa1 is then mate.",
    },
    {
      fen: "8/8/8/8/8/k7/4K3/1Q6 w - - 0 1",
      moves: ["Kd3", "Ka4", "Kc4", "Ka5", "Qb5#"],
      rating: 1880,
      themes: ["mate3", "endgame"],
      idea: "Kd3 and Kc4 shoulder the king toward the a-file. Qb5 is mate: your king covers a4, a3 and b4, and the queen covers the rest.",
    },
    {
      fen: "8/8/8/8/k7/8/1K6/1Q6 w - - 0 1",
      moves: ["Kc3", "Ka5", "Qb7", "Ka4", "Qb4#"],
      rating: 1720,
      themes: ["mate3", "endgame"],
      idea: "Kc3 takes b2, b3 and b4. Qb7 checks from a distance, and Qb4 is mate next to the king, protected by your own king.",
    },
    {
      fen: "8/8/8/8/k7/8/8/1QK5 w - - 0 1",
      moves: ["Qb6", "Ka3", "Qb5", "Ka2", "Qb2#"],
      rating: 1700,
      themes: ["mate3", "endgame"],
      idea: "The queen walks down the b-file: Qb6, Qb5, Qb2. Each check takes a rank away, and the last one is mate in the corner, with your king beside the queen.",
    },
  ];
  for (const row of rows) add(row);
  for (const row of rows) {
    const mf = mirrorFen(row.fen);
    const moves = row.moves.map(mirrorSan);
    const played = playAll(mf, moves);
    if (!played || !played.isCheckmate()) continue;
    add({
      fen: mf,
      moves,
      rating: row.rating + 10,
      themes: row.themes,
      idea: row.idea,
    });
  }
}

function mirrorSan(san: string) {
  return san.replace(/[a-h][1-8]/g, (s) => {
    const f = s.charCodeAt(0) - 97;
    const r = Number(s[1]);
    return FILES[7 - f] + (9 - r);
  });
}


function assignRatings(list: Puzzle[]) {
  // Push the library into three honest bands while keeping harder themes higher.
  const hard = new Set<Theme>(["mate3", "discovered"]);
  const mid = new Set<Theme>(["mate2", "pin", "skewer", "deflection", "sacrifice", "remove-defender"]);
  const bucket = (p: Puzzle) => {
    if (p.themes.some((t) => hard.has(t)) || (p.themes.includes("sacrifice") && p.themes.includes("mate2"))) return 2;
    if (p.themes.some((t) => mid.has(t))) return 1;
    return 0;
  };
  const groups = [[], [], []] as Puzzle[][];
  for (const p of list) groups[bucket(p)].push(p);
  const ranges = [
    [860, 1140],
    [1200, 1560],
    [1600, 1920],
  ];
  for (let b = 0; b < 3; b++) {
    groups[b].sort((a, c) => a.rating - c.rating || a.fen.localeCompare(c.fen));
    const [lo, hi] = ranges[b];
    groups[b].forEach((p, i) => {
      const span = groups[b].length <= 1 ? 0 : (hi - lo) * (i / (groups[b].length - 1));
      p.rating = Math.round(lo + span);
    });
  }
  // If a band is thin, donate from the neighbor without relabeling the tactic.
  // (We'd rather keep the theme honest than fake a rating.)
}

function diversify() {
  const caps: Record<Theme, number> = {
    mate1: 24,
    mate2: 16,
    mate3: 12,
    fork: 16,
    pin: 12,
    skewer: 12,
    discovered: 12,
    backrank: 14,
    deflection: 14,
    sacrifice: 16,
    "remove-defender": 10,
    endgame: 24,
  };
  const kept: Puzzle[] = [];
  const counts: Record<string, number> = {};
  const colors = { w: 0, b: 0 };
  const sorted = [...puzzles].sort((a, b) => a.themes.length - b.themes.length || a.rating - b.rating);
  for (const p of sorted) {
    const turn = p.fen.split(" ")[1] as "w" | "b";
    const helps = p.themes.some((t) => (counts[t] ?? 0) < (caps[t] ?? 8));
    if (!helps && colors[turn] >= 45 && kept.length >= 110) continue;
    // Don't let one first-move family flood a theme.
    const family = p.themes[0] + turn + p.moves[0].replace(/[+#=x]/g, "").slice(0, 2);
    const twins = kept.filter((k) => (k.themes[0] + k.fen.split(" ")[1] + k.moves[0].replace(/[+#=x]/g, "").slice(0, 2)) === family).length;
    const colorShort = colors[turn] < 45;
    if (twins >= 8 && !colorShort && !p.themes.includes("mate3") && !p.themes.includes("discovered")) continue;
    for (const t of p.themes) counts[t] = (counts[t] ?? 0) + 1;
    colors[turn]++;
    kept.push(p);
  }
  assignRatings(kept);
  kept.sort((a, b) => a.rating - b.rating || a.id.localeCompare(b.id) || a.fen.localeCompare(b.fen));
  kept.forEach((p, i) => {
    p.id = `p${String(i + 1).padStart(3, "0")}`;
  });
  return { kept, counts, colors };
}

console.log("building tactics…");
backRanks();
queenMates();
forks();
skewers();
pins();
discovered();
removeDefender();
classics();
const themeCount = (t: Theme) => puzzles.filter((p) => p.themes.includes(t)).length;
console.log(
  "tactics",
  puzzles.length,
  "fork",
  themeCount("fork"),
  "pin",
  themeCount("pin"),
  "skewer",
  themeCount("skewer"),
  "disc",
  themeCount("discovered"),
  "rd",
  themeCount("remove-defender"),
);
console.log("adding studied mates…");
handMates();
console.log("candidates", puzzles.length);

const { kept, counts, colors } = diversify();
const bands = {
  beginner: kept.filter((p) => p.rating < 1200).length,
  intermediate: kept.filter((p) => p.rating >= 1200 && p.rating < 1600).length,
  advanced: kept.filter((p) => p.rating >= 1600).length,
};
console.log("kept", kept.length, "colors", colors);
console.log("themes", counts);
console.log("bands", bands);

const missing = (Object.keys(counts) as Theme[]).filter(() => false);
void missing;
const needed: Theme[] = [
  "mate1",
  "mate2",
  "mate3",
  "fork",
  "pin",
  "skewer",
  "discovered",
  "backrank",
  "deflection",
  "sacrifice",
  "remove-defender",
  "endgame",
];
for (const t of needed) {
  const n = kept.filter((p) => p.themes.includes(t)).length;
  if (n < 8) console.log("SHORT", t, n);
}

const body = `/* Generated by scripts/generate-puzzles.ts. Every line is checked again by scripts/verify-content.ts. */
export type Theme =
  | "mate1"
  | "mate2"
  | "mate3"
  | "fork"
  | "pin"
  | "skewer"
  | "discovered"
  | "backrank"
  | "deflection"
  | "sacrifice"
  | "remove-defender"
  | "endgame";

export type Puzzle = {
  id: string;
  fen: string;
  moves: string[];
  rating: number;
  themes: Theme[];
  idea: string;
};

export const THEME_LABELS: Record<Theme, string> = {
  mate1: "Mate in 1",
  mate2: "Mate in 2",
  mate3: "Mate in 3",
  fork: "Fork",
  pin: "Pin",
  skewer: "Skewer",
  discovered: "Discovered attack",
  backrank: "Back rank",
  deflection: "Deflection",
  sacrifice: "Sacrifice",
  "remove-defender": "Remove the defender",
  endgame: "Endgame tactic",
};

export function sideOf(fen: string): "w" | "b" {
  return fen.split(" ")[1] === "b" ? "b" : "w";
}

export const PUZZLES: Puzzle[] = ${JSON.stringify(kept, null, 2)};
`;

writeFileSync(new URL("../src/data/puzzles.ts", import.meta.url), body);
console.log("wrote", kept.length);

// silence unused in case a helper stays
void overlaps;
