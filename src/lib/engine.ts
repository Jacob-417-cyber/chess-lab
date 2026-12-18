/**
 * Endgame-aware alpha-beta engine.
 * 0x88 board, legal-move generation checked against chess.js in the test suite.
 * Scores are from the side to move. Mate scores use MATE - ply.
 */

const MATE = 100000;

const PAWN = 1;
const KNIGHT = 2;
const BISHOP = 3;
const ROOK = 4;
const QUEEN = 5;
const KING = 6;

const WHITE = 0;
const BLACK = 1;

const VAL = [0, 100, 320, 330, 500, 900, 20000];

const KNIGHT_D = [33, 31, 18, 14, -33, -31, -18, -14];
const KING_D = [1, -1, 16, -16, 15, 17, -15, -17];
const BISHOP_D = [15, 17, -15, -17];
const ROOK_D = [1, -1, 16, -16];

const WK = 1;
const WQ = 2;
const BK = 4;
const BQ = 8;

type Move = {
  from: number;
  to: number;
  piece: number;
  captured: number;
  promo: number;
  flag: number; // 0 normal, 1 ep, 2 castle king, 3 castle queen
};

type Undo = {
  move: Move;
  castle: number;
  ep: number;
  half: number;
  full: number;
};

export type SearchResult = {
  uci: string;
  cp: number;
  mate: number | null;
  depth: number;
  pv: string[];
};

function pieceCode(ch: string): number {
  const color = ch === ch.toUpperCase() ? WHITE : BLACK;
  const t = { p: PAWN, n: KNIGHT, b: BISHOP, r: ROOK, q: QUEEN, k: KING }[ch.toLowerCase()];
  if (!t) return 0;
  return t | (color << 3);
}

function typeOf(p: number) {
  return p & 7;
}
function colorOf(p: number) {
  return p >> 3;
}

function fileOf(sq: number) {
  return sq & 7;
}
function rankOf(sq: number) {
  return sq >> 4;
}
function onBoard(sq: number) {
  return (sq & 0x88) === 0;
}
function alg(sq: number) {
  return "abcdefgh"[fileOf(sq)] + (rankOf(sq) + 1);
}
function parseSq(s: string) {
  return (s.charCodeAt(0) - 97) + (Number(s[1]) - 1) * 16;
}

let zReady = false;
const ZPiece: bigint[] = [];
const ZCastle: bigint[] = [];
const ZEp: bigint[] = [];
let ZSide = 0n;

function rng() {
  let x = 0x9e3779b97f4a7c15n;
  return () => {
    x = (x * 6364136223846793005n + 1n) & 0xffffffffffffffffn;
    return x;
  };
}

function initZobrist() {
  if (zReady) return;
  const r = rng();
  for (let i = 0; i < 16 * 128; i++) ZPiece.push(r());
  for (let i = 0; i < 16; i++) ZCastle.push(r());
  for (let i = 0; i < 8; i++) ZEp.push(r());
  ZSide = r();
  zReady = true;
}

export class Engine {
  private board = new Int8Array(128);
  private side = WHITE;
  private castle = 0;
  private ep = -1;
  private half = 0;
  private full = 1;
  private kings = [0, 0];
  private history: Undo[] = [];
  private hash = 0n;
  private rep = new Map<bigint, number>();
  private nodes = 0;
  private aborted = false;
  private deadline = 0;
  private ply = 0;
  private tt = new Map<bigint, { depth: number; score: number; flag: number; from: number; to: number; promo: number }>();

  stop() {
    this.aborted = true;
  }

  load(fen: string) {
    initZobrist();
    this.board.fill(0);
    this.history = [];
    this.rep.clear();
    const parts = fen.trim().split(/\s+/);
    if (parts.length < 4) throw new Error("Bad FEN");
    let rank = 7;
    let file = 0;
    for (const ch of parts[0]) {
      if (ch === "/") {
        rank--;
        file = 0;
      } else if (ch >= "1" && ch <= "8") {
        file += Number(ch);
      } else {
        const p = pieceCode(ch);
        const sq = file + rank * 16;
        this.board[sq] = p;
        if (typeOf(p) === KING) this.kings[colorOf(p)] = sq;
        file++;
      }
    }
    this.side = parts[1] === "b" ? BLACK : WHITE;
    this.castle = 0;
    if (parts[2].includes("K")) this.castle |= WK;
    if (parts[2].includes("Q")) this.castle |= WQ;
    if (parts[2].includes("k")) this.castle |= BK;
    if (parts[2].includes("q")) this.castle |= BQ;
    this.ep = parts[3] !== "-" && parts[3] ? parseSq(parts[3]) : -1;
    this.half = parts[4] ? Number(parts[4]) : 0;
    this.full = parts[5] ? Number(parts[5]) : 1;
    this.hash = this.computeHash();
    this.rep.set(this.hash, 1);
  }

  private computeHash() {
    let h = 0n;
    for (let sq = 0; sq < 128; sq++) {
      if (!onBoard(sq) || !this.board[sq]) continue;
      h ^= ZPiece[this.board[sq] * 128 + sq];
    }
    h ^= ZCastle[this.castle];
    if (this.ep >= 0) h ^= ZEp[fileOf(this.ep)];
    if (this.side === BLACK) h ^= ZSide;
    return h;
  }

  fen(): string {
    let s = "";
    for (let rank = 7; rank >= 0; rank--) {
      let empty = 0;
      for (let file = 0; file < 8; file++) {
        const p = this.board[file + rank * 16];
        if (!p) empty++;
        else {
          if (empty) s += empty;
          empty = 0;
          const t = " pnbrqk"[typeOf(p)];
          s += colorOf(p) === WHITE ? t.toUpperCase() : t;
        }
      }
      if (empty) s += empty;
      if (rank) s += "/";
    }
    let c = "";
    if (this.castle & WK) c += "K";
    if (this.castle & WQ) c += "Q";
    if (this.castle & BK) c += "k";
    if (this.castle & BQ) c += "q";
    if (!c) c = "-";
    const ep = this.ep >= 0 ? alg(this.ep) : "-";
    return `${s} ${this.side === WHITE ? "w" : "b"} ${c} ${ep} ${this.half} ${this.full}`;
  }

  legalUci(): string[] {
    return this.genLegal().map(uciOf);
  }

  perft(depth: number): number {
    if (depth === 0) return 1;
    let n = 0;
    for (const m of this.genLegal()) {
      this.make(m);
      n += this.perft(depth - 1);
      this.unmake();
    }
    return n;
  }

  /** Search. cp and mate are from White's point of view. mate > 0 means White is mating. */
  search(fen: string, opts: { depth: number; movetime: number; skill: number }): SearchResult {
    this.load(fen);
    this.aborted = false;
    this.tt.clear();
    this.deadline = Date.now() + Math.max(40, opts.movetime);
    const moves = this.genLegal();
    if (!moves.length) {
      const mate = this.inCheck(this.side) ? (this.side === WHITE ? -1 : 1) : null;
      return { uci: "", cp: mate ? (mate > 0 ? MATE : -MATE) : 0, mate, depth: 0, pv: [] };
    }
    const pieces = this.countPieces();
    let maxDepth = opts.depth;
    if (pieces <= 5) maxDepth = Math.max(maxDepth, 8);
    else if (pieces <= 8) maxDepth = Math.max(maxDepth, 6);
    maxDepth = Math.min(maxDepth, 10);

    let best = moves[0];
    let bestScore = -MATE;
    let doneDepth = 1;
    const scored: { m: Move; s: number }[] = [];

    for (let d = 1; d <= maxDepth; d++) {
      if (d > 1 && Date.now() > this.deadline) break;
      this.ply = 0;
      this.nodes = 0;
      const trial: { m: Move; s: number }[] = [];
      let alpha = -MATE;
      const beta = MATE;
      const ordered = this.order(moves, d > 1 ? best : null);
      let depthAborted = false;
      for (const m of ordered) {
        this.make(m);
        const s = -this.alphabeta(d - 1, -beta, -alpha);
        this.unmake();
        if (this.aborted) {
          depthAborted = true;
          break;
        }
        trial.push({ m, s });
        if (s > alpha) {
          alpha = s;
          best = m;
          bestScore = s;
        }
      }
      if (depthAborted && d > 1) break;
      doneDepth = d;
      scored.length = 0;
      for (const t of trial) scored.push(t);
      scored.sort((a, b) => b.s - a.s);
      best = scored[0].m;
      bestScore = scored[0].s;
      if (bestScore > MATE - 50) break;
    }

    const chosen = this.pick(scored.length ? scored : [{ m: best, s: bestScore }], opts.skill);
    const white = this.toWhite(bestScore);
    return { uci: uciOf(chosen), cp: white.cp, mate: white.mate, depth: doneDepth, pv: [uciOf(chosen)] };
  }

  private pick(scored: { m: Move; s: number }[], skill: number): Move {
    if (!scored.length) return { from: 0, to: 0, piece: 0, captured: 0, promo: 0, flag: 0 };
    if (skill >= 18 || scored.length === 1) return scored[0].m;
    const temp = (20 - skill) * 35;
    const top = scored.slice(0, 4);
    const weights = top.map((t) => Math.exp((t.s - top[0].s) / temp));
    const sum = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * sum;
    for (let i = 0; i < top.length; i++) {
      r -= weights[i];
      if (r <= 0) return top[i].m;
    }
    return top[0].m;
  }

  private toWhite(score: number): { cp: number; mate: number | null } {
    const w = this.side === WHITE ? score : -score;
    if (w > MATE - 800) {
      const plies = MATE - w;
      return { cp: 10000, mate: Math.max(1, Math.ceil(plies / 2)) };
    }
    if (w < -(MATE - 800)) {
      const plies = MATE + w;
      return { cp: -10000, mate: -Math.max(1, Math.ceil(plies / 2)) };
    }
    return { cp: w, mate: null };
  }

  private alphabeta(depth: number, alpha: number, beta: number): number {
    this.nodes++;
    if ((this.nodes & 2047) === 0 && Date.now() > this.deadline) {
      this.aborted = true;
      return alpha;
    }
    if (this.aborted) return alpha;

    const reps = this.rep.get(this.hash) ?? 0;
    if (reps >= 2 || this.half >= 100) return 0;

    const tt = this.tt.get(this.hash);
    if (tt && tt.depth >= depth) {
      const sc = this.fromTT(tt.score);
      if (tt.flag === 0) return sc;
      if (tt.flag === 2 && sc >= beta) return sc;
      if (tt.flag === 1 && sc <= alpha) return sc;
    }

    const check = this.inCheck(this.side);
    if (depth <= 0) return this.quiesce(alpha, beta, check, 0);

    const moves = this.genLegal();
    if (!moves.length) return check ? -(MATE - this.ply) : 0;

    const hashMove = tt ? { from: tt.from, to: tt.to, promo: tt.promo } : null;
    const ordered = this.order(moves, hashMove);
    let bestFrom = 0;
    let bestTo = 0;
    let bestPromo = 0;
    let bestScore = -MATE;
    let flag = 1;
    const alpha0 = alpha;

    for (const m of ordered) {
      this.make(m);
      const s = -this.alphabeta(depth - 1, -beta, -alpha);
      this.unmake();
      if (this.aborted) return alpha;
      if (s > bestScore) {
        bestScore = s;
        bestFrom = m.from;
        bestTo = m.to;
        bestPromo = m.promo;
      }
      if (s > alpha) {
        alpha = s;
        flag = 0;
      }
      if (alpha >= beta) {
        this.tt.set(this.hash, {
          depth,
          score: this.toTT(s),
          flag: 2,
          from: m.from,
          to: m.to,
          promo: m.promo,
        });
        return s;
      }
    }
    if (bestScore <= alpha0) flag = 1;
    this.tt.set(this.hash, {
      depth,
      score: this.toTT(bestScore),
      flag,
      from: bestFrom,
      to: bestTo,
      promo: bestPromo,
    });
    return bestScore;
  }

  private toTT(score: number) {
    if (score > MATE - 800) return score + this.ply;
    if (score < -(MATE - 800)) return score - this.ply;
    return score;
  }
  private fromTT(score: number) {
    if (score > MATE - 800) return score - this.ply;
    if (score < -(MATE - 800)) return score + this.ply;
    return score;
  }

  private quiesce(alpha: number, beta: number, check: boolean, q: number): number {
    if (this.aborted) return alpha;
    if (!check) {
      const stand = this.evaluate();
      if (stand >= beta) return beta;
      if (stand > alpha) alpha = stand;
    }
    if (q > 6) return this.evaluate();
    const moves = check ? this.genLegal() : this.genLegal().filter((m) => m.captured || m.promo);
    if (check && !moves.length) return -(MATE - this.ply);
    for (const m of this.order(moves, null)) {
      this.make(m);
      const s = -this.quiesce(-beta, -alpha, this.inCheck(this.side), q + 1);
      this.unmake();
      if (s >= beta) return beta;
      if (s > alpha) alpha = s;
    }
    return alpha;
  }

  private order(moves: Move[], hint: { from: number; to: number; promo?: number } | null) {
    const scored = moves.map((m) => {
      let s = 0;
      if (hint && m.from === hint.from && m.to === hint.to && (hint.promo == null || m.promo === hint.promo)) s += 100000;
      if (m.captured) s += VAL[typeOf(m.captured)] * 10 - VAL[typeOf(m.piece)];
      if (m.promo) s += VAL[m.promo];
      return { m, s };
    });
    scored.sort((a, b) => b.s - a.s);
    return scored.map((x) => x.m);
  }

  private evaluate(): number {
    let score = 0;
    let phase = 0;
    const pawns: number[][] = [[], []];
    const kings = this.kings;
    let bishops: number[][] = [[], []];
    const rooks: number[][] = [[], []];
    let queens = [0, 0];
    let knights = [0, 0];
    let total = [0, 0];

    for (let sq = 0; sq < 128; sq++) {
      if (!onBoard(sq)) continue;
      const p = this.board[sq];
      if (!p) continue;
      const c = colorOf(p);
      const t = typeOf(p);
      const sign = c === WHITE ? 1 : -1;
      const r = rankOf(sq);
      const f = fileOf(sq);
      const rr = c === WHITE ? r : 7 - r;
      const fileCent = Math.min(f, 7 - f);
      const rankCent = Math.min(r, 7 - r);
      score += sign * VAL[t];
      total[c] += t === KING ? 0 : VAL[t];
      if (t === PAWN) {
        pawns[c].push(sq);
        score += sign * (8 * rr + 2 * fileCent);
        phase += 0;
      } else if (t === KNIGHT) {
        knights[c]++;
        score += sign * (6 * fileCent + 4 * rankCent);
        phase += 1;
      } else if (t === BISHOP) {
        bishops[c].push(sq);
        score += sign * (4 * fileCent + 3 * rankCent);
        phase += 1;
      } else if (t === ROOK) {
        rooks[c].push(sq);
        if (rr === 6) score += sign * 18;
        phase += 2;
      } else if (t === QUEEN) {
        queens[c]++;
        score += sign * (2 * fileCent + rankCent);
        phase += 4;
      }
    }

    const eg = Math.max(0, Math.min(1, (24 - phase) / 24));
    for (const c of [WHITE, BLACK]) {
      const sign = c === WHITE ? 1 : -1;
      const k = kings[c];
      const kf = fileOf(k);
      const kr = rankOf(k);
      const mid =
        kr <= 1 && (kf >= 5 || kf <= 2) ? 18 : 0;
      const end = 8 * Math.min(kf, 7 - kf) + 8 * Math.min(kr, 7 - kr);
      score += sign * (mid * (1 - eg) + end * eg);
    }

    // Passed pawns
    for (const c of [WHITE, BLACK]) {
      const sign = c === WHITE ? 1 : -1;
      const enemy = c ^ 1;
      for (const sq of pawns[c]) {
        const f = fileOf(sq);
        const r = rankOf(sq);
        let passed = true;
        for (const epawn of pawns[enemy]) {
          const ef = fileOf(epawn);
          const er = rankOf(epawn);
          if (Math.abs(ef - f) <= 1 && (c === WHITE ? er > r : er < r)) {
            passed = false;
            break;
          }
        }
        if (!passed) continue;
        const adv = c === WHITE ? r : 7 - r;
        score += sign * (12 + adv * adv * 4) * (0.45 + eg);
        // king support / enemy king distance
        const myD = cheb(kings[c], sq);
        const enD = cheb(kings[enemy], sq);
        score += sign * (enD - myD) * (4 + adv);
      }
    }

    if (bishops[0].length >= 2) score += 30;
    if (bishops[1].length >= 2) score -= 30;

    score += this.endgameKnowledge(pawns, bishops, rooks, queens, knights, total, eg);

    return this.side === WHITE ? score : -score;
  }

  private endgameKnowledge(
    pawns: number[][],
    bishops: number[][],
    rooks: number[][],
    queens: number[],
    knights: number[],
    total: number[],
    eg: number,
  ): number {
    let score = 0;
    const noPawns = pawns[0].length === 0 && pawns[1].length === 0;

    const basic = (strong: number, weak: number, push: number) => {
      const edge = edgeDist(this.kings[weak]);
      const dist = cheb(this.kings[strong], this.kings[weak]);
      const bonus = (3 - edge) * push + (8 - dist) * 12;
      score += strong === WHITE ? bonus : -bonus;
    };

    if (noPawns && queens[0] + queens[1] === 1 && rooks[0].length + rooks[1].length === 0 && bishops[0].length + bishops[1].length === 0 && knights[0] + knights[1] === 0) {
      const strong = queens[0] ? WHITE : BLACK;
      basic(strong, strong ^ 1, 48);
    }
    if (noPawns && rooks[0].length + rooks[1].length === 1 && queens[0] + queens[1] === 0 && bishops[0].length + bishops[1].length === 0 && knights[0] + knights[1] === 0) {
      const strong = rooks[0].length ? WHITE : BLACK;
      basic(strong, strong ^ 1, 36);
      const rook = rooks[strong][0];
      const cut = cutsOff(rook, this.kings[strong], this.kings[strong ^ 1]);
      score += (strong === WHITE ? 1 : -1) * (cut ? 40 : 0);
    }
    if (noPawns && rooks[0].length === 2 && total[1] === 0) basic(WHITE, BLACK, 50);
    if (noPawns && rooks[1].length === 2 && total[0] === 0) basic(BLACK, WHITE, 50);
    if (noPawns && bishops[0].length === 2 && total[1] === 0) basic(WHITE, BLACK, 40);
    if (noPawns && bishops[1].length === 2 && total[0] === 0) basic(BLACK, WHITE, 40);

    // King and pawn vs king
    if (queens[0] + queens[1] + rooks[0].length + rooks[1].length + bishops[0].length + bishops[1].length + knights[0] + knights[1] === 0) {
      if (pawns[0].length === 1 && pawns[1].length === 0) score += this.kpk(WHITE, pawns[0][0]);
      if (pawns[1].length === 1 && pawns[0].length === 0) score -= this.kpk(BLACK, pawns[1][0]);
    }

    // Rook and pawn vs rook
    if (
      queens[0] + queens[1] === 0 &&
      bishops[0].length + bishops[1].length === 0 &&
      knights[0] + knights[1] === 0 &&
      rooks[0].length === 1 &&
      rooks[1].length === 1 &&
      pawns[0].length + pawns[1].length === 1
    ) {
      const strong = pawns[0].length ? WHITE : BLACK;
      const pawn = pawns[strong][0];
      const pr = rankOf(pawn);
      const adv = strong === WHITE ? pr : 7 - pr;
      const defKing = this.kings[strong ^ 1];
      const attKing = this.kings[strong];
      const defRook = rooks[strong ^ 1][0];
      const fileGap = Math.abs(fileOf(defKing) - fileOf(pawn));
      let bonus = adv * 18;
      // Lucena-ish: pawn on 7th, king in front, enemy king cut off
      if (adv === 6 && rankOf(attKing) === (strong === WHITE ? 7 : 0) && fileGap >= 2) bonus += 160;
      // Philidor: defender rook on the rank in front of a pawn that has not reached the 6th
      const frontRank = strong === WHITE ? pr + 1 : pr - 1;
      if (adv <= 4 && rankOf(defRook) === frontRank) bonus -= 140;
      // Checking from behind once the pawn steps to the 6th
      const backRank = strong === WHITE ? 7 : 0;
      if (adv >= 5 && rankOf(defRook) === backRank && fileOf(defRook) !== fileOf(pawn)) bonus -= 80;
      // Rook behind own passer
      if ((strong === WHITE && rankOf(rooks[strong][0]) < pr) || (strong === BLACK && rankOf(rooks[strong][0]) > pr)) {
        if (fileOf(rooks[strong][0]) === fileOf(pawn)) bonus += 25;
      }
      score += strong === WHITE ? bonus : -bonus;
    }

    // Queen vs pawn
    if (
      knights[0] + knights[1] === 0 &&
      bishops[0].length + bishops[1].length === 0 &&
      rooks[0].length + rooks[1].length === 0 &&
      ((queens[0] === 1 && queens[1] === 0 && pawns[1].length === 1 && pawns[0].length === 0) ||
        (queens[1] === 1 && queens[0] === 0 && pawns[0].length === 1 && pawns[1].length === 0))
    ) {
      const qSide = queens[0] ? WHITE : BLACK;
      const pawn = pawns[qSide ^ 1][0];
      const pr = rankOf(pawn);
      const pf = fileOf(pawn);
      const on7 = qSide === WHITE ? pr === 1 : pr === 6;
      const drawingFile = pf === 0 || pf === 7 || pf === 2 || pf === 5;
      const kingNear = cheb(this.kings[qSide ^ 1], pawn) <= 1;
      let qScore = 700;
      if (on7 && drawingFile && kingNear) qScore = 0;
      else if (on7 && drawingFile) qScore = 180;
      else if (on7) qScore = 500;
      score += qSide === WHITE ? qScore : -qScore;
    }

    // Opposite-colored bishops: one pawn often isn't enough
    if (bishops[0].length === 1 && bishops[1].length === 1 && queens[0] + queens[1] === 0 && rooks[0].length + rooks[1].length === 0 && knights[0] + knights[1] === 0) {
      const bc0 = (fileOf(bishops[0][0]) + rankOf(bishops[0][0])) & 1;
      const bc1 = (fileOf(bishops[1][0]) + rankOf(bishops[1][0])) & 1;
      if (bc0 !== bc1) {
        const diff = pawns[0].length - pawns[1].length;
        if (Math.abs(diff) <= 1) score *= 0.35;
      }
    }

    // Bad bishop: enemy pawns fixed on the bishop's color helps the knight
    if (eg > 0.5 && knights[0] === 1 && bishops[1].length === 1 && queens[0] + queens[1] + rooks[0].length + rooks[1].length === 0) {
      score += 25;
    }
    if (eg > 0.5 && knights[1] === 1 && bishops[0].length === 1 && queens[0] + queens[1] + rooks[0].length + rooks[1].length === 0) {
      score -= 25;
    }

    return score;
  }

  /** Bonus for the side with the single pawn, in white-positive pawns of that side. */
  private kpk(side: number, pawn: number): number {
    const enemy = side ^ 1;
    const r = rankOf(pawn);
    const f = fileOf(pawn);
    const adv = side === WHITE ? r : 7 - r;
    const myK = this.kings[side];
    const enK = this.kings[enemy];
    let bonus = adv * 20;

    // Rule of the square
    const promoRank = side === WHITE ? 7 : 0;
    let pawnMoves = Math.abs(promoRank - r);
    if (side === WHITE && r === 1) pawnMoves -= 1;
    if (side === BLACK && r === 6) pawnMoves -= 1;
    const kingMoves = Math.max(Math.abs(fileOf(enK) - f), Math.abs(rankOf(enK) - promoRank));
    const pawnToMove = this.side === side;
    const catches = pawnToMove ? kingMoves > pawnMoves : kingMoves >= pawnMoves;
    // If the defending king is outside the square, the pawn runs.
    if (!catches && cheb(enK, pawn) > 1) bonus += 420;

    // Key squares: king on a key square is a win (pawn not yet lost)
    const keyRank = adv >= 4 ? (side === WHITE ? r + 1 : r - 1) : side === WHITE ? r + 2 : r - 2;
    if (rankOf(myK) === keyRank && Math.abs(fileOf(myK) - f) <= 1 && adv < 6) bonus += 80;

    // Opposition on the pawn's file
    if (fileOf(myK) === fileOf(enK)) {
      const dist = Math.abs(rankOf(myK) - rankOf(enK));
      if (dist >= 2 && dist % 2 === 0) {
        const ahead = side === WHITE ? rankOf(myK) > r : rankOf(myK) < r;
        const hasOpp = this.side !== side; // the side not to move has the opposition
        if (ahead && hasOpp) bonus += 70;
        if (ahead && !hasOpp) bonus -= 20;
      }
    }
    // King in front of the pawn
    const kingInFront = side === WHITE ? rankOf(myK) > r && Math.abs(fileOf(myK) - f) <= 1 : rankOf(myK) < r && Math.abs(fileOf(myK) - f) <= 1;
    if (kingInFront) bonus += 35;
    bonus += (cheb(enK, pawn) - cheb(myK, pawn)) * 6;
    return bonus;
  }

  private countPieces() {
    let n = 0;
    for (let sq = 0; sq < 128; sq++) if (onBoard(sq) && this.board[sq]) n++;
    return n;
  }

  private inCheck(color: number) {
    return this.attacked(this.kings[color], color ^ 1);
  }

  private attacked(sq: number, by: number): boolean {
    const pawnDir = by === WHITE ? -16 : 16;
    for (const df of [-1, 1]) {
      const from = sq + pawnDir + df;
      if (onBoard(from) && this.board[from] === (PAWN | (by << 3))) return true;
    }
    for (const d of KNIGHT_D) {
      const from = sq + d;
      if (onBoard(from) && this.board[from] === (KNIGHT | (by << 3))) return true;
    }
    if (this.slideAttack(sq, by, BISHOP) || this.slideAttack(sq, by, ROOK)) return true;
    for (const d of KING_D) {
      const from = sq + d;
      if (onBoard(from) && this.board[from] === (KING | (by << 3))) return true;
    }
    return false;
  }

  private slideAttack(sq: number, by: number, kind: number) {
    const dirs = kind === BISHOP ? BISHOP_D : ROOK_D;
    const queen = QUEEN | (by << 3);
    const slider = kind | (by << 3);
    for (const d of dirs) {
      let t = sq + d;
      while (onBoard(t)) {
        const p = this.board[t];
        if (p) {
          if (p === slider || p === queen) return true;
          break;
        }
        t += d;
      }
    }
    return false;
  }

  private genLegal(): Move[] {
    const pseudo = this.genPseudo();
    const legal: Move[] = [];
    for (const m of pseudo) {
      this.make(m);
      const bad = this.inCheck(this.side ^ 1);
      this.unmake();
      if (!bad) legal.push(m);
    }
    return legal;
  }

  private genPseudo(): Move[] {
    const moves: Move[] = [];
    const us = this.side;
    const them = us ^ 1;
    const pawnPush = us === WHITE ? 16 : -16;
    const startRank = us === WHITE ? 1 : 6;
    const promoRank = us === WHITE ? 7 : 0;
    for (let sq = 0; sq < 128; sq++) {
      if (!onBoard(sq)) continue;
      const p = this.board[sq];
      if (!p || colorOf(p) !== us) continue;
      const t = typeOf(p);
      if (t === PAWN) {
        const one = sq + pawnPush;
        if (onBoard(one) && !this.board[one]) {
          this.pushPawn(moves, sq, one, p, 0, rankOf(one) === promoRank);
          const two = one + pawnPush;
          if (rankOf(sq) === startRank && onBoard(two) && !this.board[two]) {
            moves.push({ from: sq, to: two, piece: p, captured: 0, promo: 0, flag: 0 });
          }
        }
        for (const df of [-1, 1]) {
          const to = sq + pawnPush + df;
          if (!onBoard(to)) continue;
          if (this.board[to] && colorOf(this.board[to]) === them) {
            this.pushPawn(moves, sq, to, p, this.board[to], rankOf(to) === promoRank);
          } else if (to === this.ep) {
            const capSq = to - pawnPush;
            moves.push({ from: sq, to, piece: p, captured: this.board[capSq], promo: 0, flag: 1 });
          }
        }
      } else if (t === KNIGHT || t === KING) {
        const dirs = t === KNIGHT ? KNIGHT_D : KING_D;
        for (const d of dirs) {
          const to = sq + d;
          if (!onBoard(to)) continue;
          const cap = this.board[to];
          if (cap && colorOf(cap) === us) continue;
          moves.push({ from: sq, to, piece: p, captured: cap || 0, promo: 0, flag: 0 });
        }
      } else {
        const dirs = t === BISHOP ? BISHOP_D : t === ROOK ? ROOK_D : KING_D;
        for (const d of dirs) {
          let to = sq + d;
          while (onBoard(to)) {
            const cap = this.board[to];
            if (!cap) moves.push({ from: sq, to, piece: p, captured: 0, promo: 0, flag: 0 });
            else {
              if (colorOf(cap) === them) moves.push({ from: sq, to, piece: p, captured: cap, promo: 0, flag: 0 });
              break;
            }
            to += d;
          }
        }
      }
    }
    this.genCastle(moves, us);
    return moves;
  }

  private pushPawn(moves: Move[], from: number, to: number, piece: number, captured: number, promo: boolean) {
    if (promo) {
      for (const pr of [QUEEN, ROOK, BISHOP, KNIGHT]) {
        moves.push({ from, to, piece, captured, promo: pr, flag: 0 });
      }
    } else {
      moves.push({ from, to, piece, captured, promo: 0, flag: 0 });
    }
  }

  private genCastle(moves: Move[], us: number) {
    if (this.inCheck(us)) return;
    const kingFrom = us === WHITE ? 4 : 116;
    if (this.kings[us] !== kingFrom || this.board[kingFrom] !== (KING | (us << 3))) return;
    const kRight = us === WHITE ? WK : BK;
    const qRight = us === WHITE ? WQ : BQ;
    const rookK = us === WHITE ? 7 : 119;
    const rookQ = us === WHITE ? 0 : 112;
    if (this.castle & kRight) {
      const f1 = kingFrom + 1;
      const g1 = kingFrom + 2;
      if (!this.board[f1] && !this.board[g1] && this.board[rookK] === (ROOK | (us << 3)) && this.castleSafe(us, [kingFrom, f1, g1])) {
        moves.push({ from: kingFrom, to: g1, piece: KING | (us << 3), captured: 0, promo: 0, flag: 2 });
      }
    }
    if (this.castle & qRight) {
      const d1 = kingFrom - 1;
      const c1 = kingFrom - 2;
      const b1 = kingFrom - 3;
      if (!this.board[d1] && !this.board[c1] && !this.board[b1] && this.board[rookQ] === (ROOK | (us << 3)) && this.castleSafe(us, [kingFrom, d1, c1])) {
        moves.push({ from: kingFrom, to: c1, piece: KING | (us << 3), captured: 0, promo: 0, flag: 3 });
      }
    }
  }

  /** King is lifted so a ray cannot hide behind it. */
  private castleSafe(us: number, squares: number[]) {
    const kingSq = this.kings[us];
    const piece = this.board[kingSq];
    this.board[kingSq] = 0;
    let safe = true;
    for (const sq of squares) {
      if (this.attacked(sq, us ^ 1)) {
        safe = false;
        break;
      }
    }
    this.board[kingSq] = piece;
    return safe;
  }

  private make(m: Move) {
    const undo: Undo = { move: m, castle: this.castle, ep: this.ep, half: this.half, full: this.full };
    this.history.push(undo);
    const prevRep = this.rep.get(this.hash) ?? 0;
    if (prevRep <= 1) this.rep.delete(this.hash);
    else this.rep.set(this.hash, prevRep - 1);

    const us = this.side;
    const them = us ^ 1;
    this.hash ^= ZCastle[this.castle];
    if (this.ep >= 0) this.hash ^= ZEp[fileOf(this.ep)];

    this.board[m.from] = 0;
    if (m.flag === 1) {
      const capSq = m.to + (us === WHITE ? -16 : 16);
      this.board[capSq] = 0;
    }
    let placed = m.promo ? m.promo | (us << 3) : m.piece;
    this.board[m.to] = placed;
    if (typeOf(m.piece) === KING) this.kings[us] = m.to;

    if (m.flag === 2) {
      const rookFrom = us === WHITE ? 7 : 119;
      const rookTo = m.to - 1;
      this.board[rookTo] = this.board[rookFrom];
      this.board[rookFrom] = 0;
    } else if (m.flag === 3) {
      const rookFrom = us === WHITE ? 0 : 112;
      const rookTo = m.to + 1;
      this.board[rookTo] = this.board[rookFrom];
      this.board[rookFrom] = 0;
    }

    // castling rights
    if (typeOf(m.piece) === KING) {
      if (us === WHITE) this.castle &= ~(WK | WQ);
      else this.castle &= ~(BK | BQ);
    }
    if (m.from === 4 || m.to === 4) {
      /* king square handled above */
    }
    if (m.from === 0 || m.to === 0) this.castle &= ~WQ;
    if (m.from === 7 || m.to === 7) this.castle &= ~WK;
    if (m.from === 112 || m.to === 112) this.castle &= ~BQ;
    if (m.from === 119 || m.to === 119) this.castle &= ~BK;

    let ep = -1;
    if (typeOf(m.piece) === PAWN && Math.abs(rankOf(m.to) - rankOf(m.from)) === 2) {
      ep = (m.from + m.to) >> 1;
      // only if an enemy pawn can capture
      const victim = m.to;
      let can = false;
      for (const df of [-1, 1]) {
        const adj = victim + df;
        if (onBoard(adj) && this.board[adj] === (PAWN | (them << 3))) can = true;
      }
      if (!can) ep = -1;
    }
    this.ep = ep;

    if (typeOf(m.piece) === PAWN || m.captured) this.half = 0;
    else this.half++;
    if (us === BLACK) this.full++;
    this.side = them;
    this.ply++;
    this.hash = this.computeHash();
    this.rep.set(this.hash, (this.rep.get(this.hash) ?? 0) + 1);
  }

  private unmake() {
    const undo = this.history.pop();
    if (!undo) return;
    const cur = this.rep.get(this.hash) ?? 1;
    if (cur <= 1) this.rep.delete(this.hash);
    else this.rep.set(this.hash, cur - 1);

    const m = undo.move;
    this.side ^= 1;
    const us = this.side;
    this.board[m.to] = 0;
    this.board[m.from] = m.piece;
    if (typeOf(m.piece) === KING) this.kings[us] = m.from;
    if (m.flag === 1) {
      const capSq = m.to + (us === WHITE ? -16 : 16);
      this.board[capSq] = m.captured;
    } else if (m.captured && m.flag !== 1) {
      this.board[m.to] = m.captured;
    }
    if (m.flag === 2) {
      const rookFrom = us === WHITE ? 7 : 119;
      const rookTo = m.to - 1;
      this.board[rookFrom] = this.board[rookTo];
      this.board[rookTo] = 0;
    } else if (m.flag === 3) {
      const rookFrom = us === WHITE ? 0 : 112;
      const rookTo = m.to + 1;
      this.board[rookFrom] = this.board[rookTo];
      this.board[rookTo] = 0;
    }
    this.castle = undo.castle;
    this.ep = undo.ep;
    this.half = undo.half;
    this.full = undo.full;
    this.ply--;
    this.hash = this.computeHash();
    this.rep.set(this.hash, (this.rep.get(this.hash) ?? 0) + 1);
  }
}

function uciOf(m: Move) {
  let u = alg(m.from) + alg(m.to);
  if (m.promo) u += " nbrq"[m.promo];
  return u;
}

function cheb(a: number, b: number) {
  return Math.max(Math.abs(fileOf(a) - fileOf(b)), Math.abs(rankOf(a) - rankOf(b)));
}
function edgeDist(sq: number) {
  const f = fileOf(sq);
  const r = rankOf(sq);
  return Math.min(f, 7 - f, r, 7 - r);
}
function cutsOff(rook: number, myKing: number, enemy: number) {
  const rf = fileOf(rook);
  const rr = rankOf(rook);
  const sameFileBetween =
    rf !== fileOf(enemy) &&
    ((fileOf(myKing) < rf && rf < fileOf(enemy)) || (fileOf(enemy) < rf && rf < fileOf(myKing)));
  const sameRankBetween =
    rr !== rankOf(enemy) &&
    ((rankOf(myKing) < rr && rr < rankOf(enemy)) || (rankOf(enemy) < rr && rr < rankOf(myKing)));
  return sameFileBetween || sameRankBetween;
}
