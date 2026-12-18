import { Chess } from "chess.js";
import { material, other, pawnCount, pieceCount, type Side } from "./chess";
import type { Goal } from "../data/endgames";

export type Snapshot = {
  pawns: Record<Side, number>;
  rooks: Record<Side, number>;
  material: Record<Side, number>;
};

export type Verdict = { state: "play" | "success" | "fail"; note: string };

export function snapshot(chess: Chess): Snapshot {
  return {
    pawns: { w: pawnCount(chess, "w"), b: pawnCount(chess, "b") },
    rooks: { w: pieceCount(chess, "w", "r"), b: pieceCount(chess, "b", "r") },
    material: { w: material(chess, "w"), b: material(chess, "b") },
  };
}

function nonPawn(chess: Chess, side: Side) {
  return material(chess, side) - pawnCount(chess, side);
}

function promoted(chess: Chess, side: Side, start: Snapshot) {
  const before = start.material[side] - start.pawns[side];
  return pawnCount(chess, side) < start.pawns[side] && nonPawn(chess, side) > before;
}

export function judge(chess: Chess, side: Side, goal: Goal, start: Snapshot, userMoves: number): Verdict {
  const opp = other(side);
  const mated = chess.isCheckmate();
  const userMated = mated && chess.turn() === side;
  const oppMated = mated && chess.turn() === opp;
  const drawn = chess.isDraw();
  const myPromo = promoted(chess, side, start);
  const oppPromo = promoted(chess, opp, start);
  const wonPawn = pawnCount(chess, opp) < start.pawns[opp];
  const wonRook = pieceCount(chess, opp, "r") < start.rooks[opp];
  const lostRook = pieceCount(chess, side, "r") < start.rooks[side];
  const lostPawn = pawnCount(chess, side) < start.pawns[side] && !myPromo;
  const lostMaterial = material(chess, side) < start.material[side] && !myPromo;
  const outOfTime = userMoves >= goal.moves;

  if (goal.type === "study") {
    if (outOfTime || chess.isGameOver()) return { state: "success", note: "That is the end of the study. Read the lesson against what happened." };
    return { state: "play", note: "" };
  }

  if (oppMated && (goal.type === "mate" || goal.type === "convert" || goal.type === "promote" || goal.type === "capture-pawn")) {
    return { state: "success", note: "Checkmate." };
  }
  if (userMated) return { state: "fail", note: "The king is mated." };

  if (goal.type === "promote" && myPromo) return { state: "success", note: "The pawn queens." };
  if (goal.type === "capture-pawn" && wonPawn) return { state: "success", note: "The pawn is won." };
  if (goal.type === "convert" && (myPromo || wonRook || wonPawn)) return { state: "success", note: "The ending is converted." };
  if (goal.type === "hold" && drawn) return { state: "success", note: "Drawn. The defense holds." };

  if (drawn) return { state: "fail", note: "The game is drawn, so the goal is missed." };
  if (goal.type === "mate" && lostMaterial) return { state: "fail", note: "A piece dropped. Keep the mating material on the board." };
  if (goal.type === "promote" && (lostPawn || oppPromo)) return { state: "fail", note: "The pawn never queens from here." };
  if (goal.type === "capture-pawn" && oppPromo) return { state: "fail", note: "The pawn got through." };
  if (goal.type === "convert" && (lostPawn || lostRook || oppPromo)) return { state: "fail", note: "The winning material is gone." };
  if (goal.type === "hold" && (oppPromo || lostRook || lostPawn)) return { state: "fail", note: "The defense broke." };
  if (goal.type === "hold" && outOfTime) return { state: "success", note: "You held the position." };

  if (outOfTime) return { state: "fail", note: "The move limit ran out before the goal." };
  return { state: "play", note: "" };
}
