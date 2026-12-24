import { Chess, type Move } from "chess.js";
import { playUci } from "./chess";

export type LineMove = {
  uci: string;
  san: string;
  from: string;
  to: string;
};

export function snapshotLine(chess: Chess): LineMove[] {
  return chess.history({ verbose: true }).map(fromVerbose);
}

export function fromVerbose(move: Move): LineMove {
  return {
    uci: move.from + move.to + (move.promotion ?? ""),
    san: move.san,
    from: move.from,
    to: move.to,
  };
}

export function sameLine(a: LineMove[], b: LineMove[]): boolean {
  return a.length === b.length && a.every((move, index) => move.uci === b[index]?.uci);
}

export function loadFen(fen?: string) {
  if (!fen) return new Chess();
  try {
    return new Chess(fen);
  } catch {
    return new Chess();
  }
}

export function replayLine(startFen: string | undefined, line: LineMove[], ply: number): Chess {
  const chess = loadFen(startFen);
  const last = Math.max(0, Math.min(ply, line.length));
  for (let index = 0; index < last; index++) {
    if (!playUci(chess, line[index].uci)) break;
  }
  return chess;
}
