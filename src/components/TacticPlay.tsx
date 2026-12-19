import { useEffect, useRef, useState, type ReactNode } from "react";
import { Chess } from "chess.js";
import { kingSquare, playSan, playUci, sanToSquares } from "../lib/chess";
import { playSound } from "../lib/sound";
import { Board, type Orientation } from "./Board";

type Status = "play" | "solved" | "replay";

export function TacticPlay({
  fen,
  moves,
  acceptAnyMate,
  orientation,
  sound,
  idea,
  onSolved,
  onWrong,
  onPosition,
  toolbar,
}: {
  fen: string;
  moves: string[];
  acceptAnyMate: boolean;
  orientation: Orientation;
  sound: boolean;
  idea: string;
  onSolved: () => void;
  onWrong: () => void;
  onPosition?: (fen: string) => void;
  toolbar?: ReactNode;
}) {
  const chess = useRef(new Chess(fen));
  const [version, setVersion] = useState(0);
  const [ply, setPly] = useState(0);
  const [status, setStatus] = useState<Status>("play");
  const [note, setNote] = useState("Your move.");
  const [hint, setHint] = useState(0);
  const [last, setLast] = useState<{ from: string; to: string } | null>(null);
  const reported = useRef(false);
  const solved = useRef(false);

  useEffect(() => {
    onPosition?.(chess.current.fen());
  }, [version, onPosition]);

  useEffect(() => {
    if (status !== "play" || ply % 2 === 0 || ply >= moves.length) return;
    const timer = window.setTimeout(() => {
      const played = playSan(chess.current, moves[ply]);
      if (!played) return;
      setLast({ from: played.from, to: played.to });
      setPly(ply + 1);
      setHint(0);
      setVersion((value) => value + 1);
      if (sound) playSound(played.captured ? "capture" : "move");
      if (ply + 1 >= moves.length) finish(true);
    }, 320);
    return () => window.clearTimeout(timer);
  }, [ply, status, moves, sound]);

  function finish(mate: boolean) {
    if (solved.current) return;
    solved.current = true;
    setStatus("solved");
    setNote(idea);
    if (sound) playSound(mate ? "mate" : "move");
    onSolved();
  }

  function onMove(from: string, to: string, promotion?: "q" | "r" | "b" | "n") {
    if (status !== "play" || ply % 2 === 1) return;
    const probe = new Chess(chess.current.fen());
    const played = playUci(probe, from + to + (promotion ?? ""));
    if (!played) return;
    const book = moves[ply];
    const ok = played.san === book || (acceptAnyMate && probe.isCheckmate());
    if (!ok) {
      setNote(book ? `That is not the move. Look again.` : "That move does not work.");
      if (sound) playSound("wrong");
      if (!reported.current) {
        reported.current = true;
        onWrong();
      }
      return;
    }
    chess.current = probe;
    setLast({ from: played.from, to: played.to });
    setHint(0);
    setPly(ply + 1);
    setVersion((value) => value + 1);
    if (ply + 1 >= moves.length || probe.isCheckmate()) finish(probe.isCheckmate());
    else {
      setNote("Good. Their reply is coming.");
      if (sound) playSound(played.captured ? "capture" : "move");
    }
  }

  function showHint() {
    if (status !== "play" || ply % 2 === 1) return;
    const next = Math.min(2, hint + 1);
    setHint(next);
    if (next === 1) setNote("The piece that moves is marked.");
    if (next === 2) setNote(`Play ${moves[ply]}.`);
  }

  function replay() {
    chess.current = new Chess(fen);
    setStatus("replay");
    setPly(0);
    setLast(null);
    setVersion((value) => value + 1);
    let step = 0;
    const tick = () => {
      if (step >= moves.length) {
        setStatus("solved");
        setNote(idea);
        return;
      }
      const played = playSan(chess.current, moves[step]);
      step += 1;
      if (played) setLast({ from: played.from, to: played.to });
      setPly(step);
      setVersion((value) => value + 1);
      window.setTimeout(tick, 700);
    };
    window.setTimeout(tick, 350);
  }

  const bookSquares = status === "play" && hint > 0 ? sanToSquares(chess.current, moves[ply]) : null;
  const marks = bookSquares ? (hint === 1 ? [bookSquares.from] : [bookSquares.from, bookSquares.to]) : [];
  const userTurn = status === "play" && ply % 2 === 0;
  const inCheck = Boolean(kingSquare(chess.current) && chess.current.inCheck() && status === "play");

  return (
    <div className="stack tactic-play">
      <Board
        chess={chess.current}
        orientation={orientation}
        movable={userTurn}
        lastMove={last}
        hintSquares={marks}
        onMove={onMove}
      />
      <p className={`tactic-note${status === "solved" ? " good" : ""}`}>
        {note}
        {inCheck ? " Check." : ""}
      </p>
      {toolbar}
      <div className="row tactic-tools">
        <button type="button" className="btn" onClick={showHint} disabled={!userTurn}>
          Hint
        </button>
        <button type="button" className="btn" onClick={replay} disabled={status === "play" && ply === 0}>
          Replay solution
        </button>
      </div>
      <span style={{ display: "none" }}>{version}</span>
    </div>
  );
}
