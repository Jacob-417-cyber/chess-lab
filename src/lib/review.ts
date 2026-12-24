import { Chess, type Move } from "chess.js";
import { material, pawnCount, pieceCount, type Side } from "./chess";

export type EvalSnap = { fen: string; cp: number; mate: number | null };

export type GameReview = {
  kicker: string;
  title: string;
  summary: string;
  facts: string[];
  turningPoint: string | null;
  tips: string[];
};

function scoreFromWhite(snap: EvalSnap): number {
  if (snap.mate !== null) {
    if (snap.mate === 0) return 0;
    const mag = 20 - Math.min(Math.abs(snap.mate), 19) * 0.15;
    return snap.mate > 0 ? mag : -mag;
  }
  return snap.cp / 100;
}

function formatEval(snap: EvalSnap): string {
  if (snap.mate === null) {
    const pawns = snap.cp / 100;
    const text = Math.abs(pawns).toFixed(1);
    return pawns > 0 ? `+${text}` : pawns < 0 ? `-${text}` : "0.0";
  }
  if (snap.mate === 0) return "0.0";
  return snap.mate > 0 ? `+M${snap.mate}` : `-M${Math.abs(snap.mate)}`;
}

function pieceTotal(chess: Chess): number {
  let total = 0;
  for (const row of chess.board()) {
    for (const piece of row) if (piece) total += 1;
  }
  return total;
}

function developedMinors(chess: Chess, color: Side): number {
  const back = color === "w" ? "1" : "8";
  let developed = 0;
  for (const row of chess.board()) {
    for (const piece of row) {
      if (!piece || piece.color !== color) continue;
      if (piece.type !== "n" && piece.type !== "b") continue;
      if (piece.square[1] !== back) developed += 1;
    }
  }
  return developed;
}

function kingOnHome(chess: Chess, color: Side): boolean {
  const home = color === "w" ? "e1" : "e8";
  for (const row of chess.board()) {
    for (const piece of row) {
      if (piece && piece.type === "k" && piece.color === color) return piece.square === home;
    }
  }
  return false;
}

function findKingSquare(chess: Chess, color: Side): string | null {
  for (const row of chess.board()) {
    for (const piece of row) {
      if (piece && piece.type === "k" && piece.color === color) return piece.square;
    }
  }
  return null;
}

function drawReason(chess: Chess): string {
  if (chess.isStalemate()) return "Stalemate. The side to move has no legal move and is not in check.";
  if (chess.isInsufficientMaterial()) return "Draw by insufficient material.";
  if (chess.isThreefoldRepetition()) return "Draw by threefold repetition.";
  if (chess.isDrawByFiftyMoves()) return "Draw by the fifty-move rule.";
  return "The game is drawn.";
}

function resultCopy(chess: Chess, you: Side, analysis: boolean): { kicker: string; title: string; summary: string } {
  const winner: Side | null = chess.isCheckmate() ? (chess.turn() === "w" ? "b" : "w") : null;
  if (chess.isCheckmate() && winner) {
    if (analysis) {
      return {
        kicker: "Game over",
        title: `${winner === "w" ? "White" : "Black"} wins by checkmate`,
        summary: `${winner === "w" ? "Black" : "White"} is in check and has no legal reply.`,
      };
    }
    if (winner === you) {
      return {
        kicker: "You won",
        title: "Checkmate",
        summary: "You delivered checkmate. The enemy king is in check and cannot escape, capture the checker, or block.",
      };
    }
    return {
      kicker: "You lost",
      title: "Checkmate",
      summary: "The engine delivered checkmate. Your king is in check and has no legal reply.",
    };
  }
  if (chess.isDraw() || chess.isStalemate()) {
    return {
      kicker: "Draw",
      title: chess.isStalemate() ? "Stalemate" : "Drawn game",
      summary: drawReason(chess),
    };
  }
  return {
    kicker: "Game over",
    title: "The game has ended",
    summary: "This position has no further legal play.",
  };
}

function turningPoint(history: Move[], evals: Map<string, EvalSnap>): string | null {
  let worst: { drop: number; move: Move; index: number; before: EvalSnap; after: EvalSnap } | null = null;
  for (let index = 0; index < history.length; index++) {
    const move = history[index];
    const before = evals.get(move.before);
    const after = evals.get(move.after);
    if (!before || !after) continue;
    const drop = move.color === "w" ? scoreFromWhite(before) - scoreFromWhite(after) : scoreFromWhite(after) - scoreFromWhite(before);
    if (drop < 1.5) continue;
    if (!worst || drop > worst.drop) worst = { drop, move, index, before, after };
  }
  if (!worst) return null;
  const moveNo = Math.floor(worst.index / 2) + 1;
  const side = worst.move.color === "w" ? "White" : "Black";
  const dots = worst.move.color === "w" ? "." : "...";
  return `The biggest swing was ${moveNo}${dots} ${worst.move.san} by ${side}. The evaluation moved from ${formatEval(worst.before)} to ${formatEval(worst.after)} (White's point of view).`;
}

function phaseTips(chess: Chess, history: Move[], you: Side, analysis: boolean): string[] {
  const tips: string[] = [];
  const plies = history.length;
  const fullMoves = Math.ceil(plies / 2);
  const pieces = pieceTotal(chess);
  const queens = pieceCount(chess, "w", "q") + pieceCount(chess, "b", "q");
  const youMat = material(chess, you);
  const themMat = material(chess, you === "w" ? "b" : "w");
  const youPawns = pawnCount(chess, you);
  const themPawns = pawnCount(chess, you === "w" ? "b" : "w");
  const endgame = queens === 0 || pieces <= 12;
  const opening = fullMoves <= 12 && pieces >= 26;

  if (chess.isCheckmate()) {
    const winner: Side = chess.turn() === "w" ? "b" : "w";
    if (!analysis && winner === you) {
      tips.push("After a mating attack, replay the last few checks and name why each escape square was covered.");
    } else if (!analysis) {
      tips.push("Before you move, ask whether your king is safe and whether any piece is hanging. Most short losses start with one of those two misses.");
    } else {
      tips.push("Replay the mating net: list the checking piece, the blocked flights, and any pinned defenders.");
    }
  }

  if (chess.isStalemate()) {
    const ahead = analysis ? material(chess, "w") !== material(chess, "b") : youMat !== themMat;
    if (ahead) {
      tips.push("When you are winning, leave the enemy king a legal move unless the move is check. A quiet king step or a waiting pawn move often avoids stalemate.");
    } else {
      tips.push("Stalemate is a drawing resource. If you are worse, look for a king box with no legal moves once you are not in check.");
    }
  }

  if (opening) {
    const side = analysis ? "w" : you;
    const developed = developedMinors(chess, side);
    const homeKing = kingOnHome(chess, side);
    if (developed < 3) {
      tips.push(`Only ${developed} of your minor pieces left the back rank. In the opening, develop knights and bishops before launching a pawn raid.`);
    }
    if (homeKing && fullMoves >= 8) {
      tips.push("Your king was still on its starting square late in the opening. Castle once the pieces between king and rook have moved, unless the center is already locked and safe.");
    }
    const earlyQueen = history.findIndex((move, index) => move.piece === "q" && index < 8 && (analysis || move.color === you));
    if (earlyQueen >= 0) {
      tips.push(`The queen moved early (${history[earlyQueen].san}). Bring the queen out after the minor pieces, or it becomes a target for developing attacks.`);
    }
    if (tips.length < 2) {
      tips.push("In the opening, fight for the center, develop minor pieces, and castle before starting a flank attack.");
    }
  } else if (endgame) {
    const side = analysis ? "w" : you;
    const youKing = findKingSquare(chess, side);
    if (youKing) {
      const rank = Number(youKing[1]);
      const fromHome = side === "w" ? rank : 9 - rank;
      if (fromHome <= 2) {
        tips.push("In the endgame the king is a fighting piece. Walk it toward the center or toward passed pawns instead of leaving it on the back rank.");
      }
    }
    if (youPawns + themPawns > 0) {
      tips.push(`This ending finished with ${youPawns} pawn${youPawns === 1 ? "" : "s"} for ${analysis ? "White" : "you"} and ${themPawns} for ${analysis ? "Black" : "the opponent"}. Count passed pawns and ask whose king is closer to them.`);
    } else {
      tips.push("With no pawns left, piece activity and king position decide the result. Keep your remaining pieces coordinated and restrict the enemy king.");
    }
  } else {
    tips.push("In the middlegame, improve the worst piece, watch loose pawns, and only start an attack after the king is safe.");
  }

  if (!analysis && youMat + 2 <= themMat && !chess.isCheckmate()) {
    tips.push(`You finished ${themMat - youMat} points of material down. After a capture, check that the recapture is safe before you grab a second pawn.`);
  } else if (!analysis && youMat >= themMat + 2 && chess.isDraw()) {
    tips.push("You were ahead in material and the game still ended in a draw. Convert extra material by trading pieces, not pawns, and by keeping the enemy king boxed in without stalemate.");
  }

  if (fullMoves > 0) {
    tips.push(`The game lasted ${fullMoves} move${fullMoves === 1 ? "" : "s"} and ended with ${pieces} pieces on the board.`);
  }

  return unique(tips).slice(0, 4);
}

function unique(items: string[]): string[] {
  return [...new Set(items)];
}

export function reviewGame(
  chess: Chess,
  you: Side,
  analysis: boolean,
  evals: Iterable<EvalSnap>,
): GameReview | null {
  if (!chess.isGameOver()) return null;
  const history = chess.history({ verbose: true });
  const evalMap = new Map<string, EvalSnap>();
  for (const snap of evals) evalMap.set(snap.fen, snap);
  const copy = resultCopy(chess, you, analysis);
  const pieces = pieceTotal(chess);
  const fullMoves = Math.ceil(history.length / 2);
  const facts = [
    `${fullMoves} move${fullMoves === 1 ? "" : "s"} played`,
    `${pieces} piece${pieces === 1 ? "" : "s"} left`,
    `Material: White ${material(chess, "w")} · Black ${material(chess, "b")}`,
  ];
  return {
    ...copy,
    facts,
    turningPoint: turningPoint(history, evalMap),
    tips: phaseTips(chess, history, you, analysis),
  };
}
