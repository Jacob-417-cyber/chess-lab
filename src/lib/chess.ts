import { Chess, type Move, type Square } from "chess.js";

export type Side = "w" | "b";

export function other(side: Side): Side {
  return side === "w" ? "b" : "w";
}

export function sideOfFen(fen: string): Side {
  return fen.split(" ")[1] === "b" ? "b" : "w";
}

export function playSan(chess: Chess, san: string): Move | null {
  try {
    return chess.move(san);
  } catch {
    return null;
  }
}

export function playUci(chess: Chess, uci: string): Move | null {
  if (!uci || uci.length < 4) return null;
  const from = uci.slice(0, 2) as Square;
  const to = uci.slice(2, 4) as Square;
  const promo = uci[4];
  const promotion = promo === "q" || promo === "r" || promo === "b" || promo === "n" ? promo : undefined;
  try {
    return chess.move({ from, to, promotion });
  } catch {
    return null;
  }
}

export function kingSquare(chess: Chess): string | null {
  const turn = chess.turn();
  const files = "abcdefgh";
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const piece = board[r][f];
      if (piece && piece.type === "k" && piece.color === turn) return files[f] + (8 - r);
    }
  }
  return null;
}

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

export function material(chess: Chess, color: Side): number {
  let total = 0;
  for (const row of chess.board()) {
    for (const piece of row) if (piece && piece.color === color) total += VALUE[piece.type];
  }
  return total;
}

export function pawnCount(chess: Chess, color: Side): number {
  let total = 0;
  for (const row of chess.board()) {
    for (const piece of row) if (piece && piece.type === "p" && piece.color === color) total++;
  }
  return total;
}

export function pieceCount(chess: Chess, color: Side, type: "n" | "b" | "r" | "q"): number {
  let total = 0;
  for (const row of chess.board()) {
    for (const piece of row) if (piece && piece.color === color && piece.type === type) total++;
  }
  return total;
}

export function isPromotion(chess: Chess, from: string, to: string): boolean {
  const piece = chess.get(from as Square);
  if (!piece || piece.type !== "p") return false;
  return (piece.color === "w" && to[1] === "8") || (piece.color === "b" && to[1] === "1");
}

export function sanToSquares(chess: Chess, san: string): { from: string; to: string } | null {
  const match = chess.moves({ verbose: true }).find((move) => move.san === san);
  return match ? { from: match.from, to: match.to } : null;
}
