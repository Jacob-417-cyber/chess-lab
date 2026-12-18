import { Chess } from "chess.js";
import { playUci } from "./chess";
import { engineGo } from "./engineClient";

export async function chooseEngineMove(fen: string, opts: { depth: number; movetime: number; skill: number }) {
  const result = await engineGo(fen, opts);
  const trial = new Chess(fen);
  if (result.uci && playUci(trial, result.uci)) return { uci: result.uci, cp: result.cp, mate: result.mate };
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true });
  if (!moves.length) return { uci: "", cp: result.cp, mate: result.mate };
  const pick = moves[Math.floor(Math.random() * moves.length)];
  return { uci: pick.from + pick.to + (pick.promotion ?? ""), cp: result.cp, mate: result.mate };
}
