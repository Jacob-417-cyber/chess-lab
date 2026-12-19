import { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { Board, type Orientation } from "../components/Board";
import { EvalBar, evalLabel } from "../components/EvalBar";
import { FlipButton, SideSwitch } from "../components/SideSwitch";
import { other, playUci, sideOfFen, type Side } from "../lib/chess";
import { chooseEngineMove } from "../lib/engineMove";
import { engineGo } from "../lib/engineClient";
import { playSound } from "../lib/sound";
import { useProgress } from "../state/Progress";

const LEVELS = [
  { id: "beginner", label: "Beginner", depth: 2, movetime: 450, skill: 2 },
  { id: "club", label: "Club", depth: 3, movetime: 750, skill: 12 },
  { id: "strong", label: "Strong", depth: 5, movetime: 1100, skill: 20 },
] as const;

type LevelId = (typeof LEVELS)[number]["id"];

export function Play({
  startFen,
  startAnalysis = false,
  startBottom,
}: {
  startFen?: string;
  startAnalysis?: boolean;
  startBottom?: Side;
}) {
  const { progress } = useProgress();
  const [you, setYou] = useState<Side>(() => startBottom ?? (startFen ? sideOfFen(startFen) : "w"));
  const [flip, setFlip] = useState(false);
  const [level, setLevel] = useState<LevelId>("beginner");
  const [analysis, setAnalysis] = useState(startAnalysis);
  const [nonce, setNonce] = useState(0);
  const orientation: Orientation = (flip ? other(you) : you) === "w" ? "white" : "black";
  return (
    <div className="stage">
      <Game
        key={`${level}:${you}:${nonce}:${startFen ?? ""}`}
        you={you}
        level={LEVELS.find((item) => item.id === level) ?? LEVELS[0]}
        analysis={analysis}
        orientation={orientation}
        sound={progress.sound}
        startFen={startFen}
      />
      <aside className="panel">
        <span className="kicker">Play</span>
        <h1>{analysis ? "Analysis board" : "Play the engine"}</h1>
        <SideSwitch
          label="You play"
          side={you}
          onChange={(side) => {
            setYou(side);
            setFlip(false);
          }}
        />
        <div className="row">
          {LEVELS.map((item) => (
            <button key={item.id} type="button" className="choice" aria-pressed={level === item.id} onClick={() => setLevel(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        <div className="row">
          <FlipButton onFlip={() => setFlip((value) => !value)} />
          <button type="button" className="btn" onClick={() => setNonce((value) => value + 1)}>New game</button>
          <button type="button" className="choice" aria-pressed={analysis} onClick={() => setAnalysis((value) => !value)}>
            Analysis
          </button>
        </div>
        <p className="muted">
          Analysis lets you move both sides, take back one move, and paste a FEN. Against the engine, takeback removes your move and the reply. Changing color starts a new game with that side at the bottom.
        </p>
      </aside>
    </div>
  );
}

function Game({
  you,
  level,
  analysis,
  orientation,
  sound,
  startFen,
}: {
  you: Side;
  level: (typeof LEVELS)[number];
  analysis: boolean;
  orientation: Orientation;
  sound: boolean;
  startFen?: string;
}) {
  const chess = useRef(loadStart(startFen));
  const token = useRef(0);
  const evalToken = useRef(0);
  const [version, setVersion] = useState(0);
  const [thinking, setThinking] = useState(false);
  const [last, setLast] = useState<{ from: string; to: string } | null>(null);
  const [note, setNote] = useState("Your move.");
  const [fenText, setFenText] = useState(chess.current.fen());
  const [score, setScore] = useState<{ cp: number; mate: number | null }>({ cp: 0, mate: null });

  const over = chess.current.isGameOver();

  useEffect(() => {
    if (analysis || chess.current.isGameOver() || chess.current.turn() === you) return;
    const id = ++token.current;
    const fen = chess.current.fen();
    setThinking(true);
    chooseEngineMove(fen, level).then((result) => {
      if (id !== token.current || chess.current.fen() !== fen) return;
      const played = result.uci ? playUci(chess.current, result.uci) : null;
      setThinking(false);
      if (!played) return;
      setLast({ from: played.from, to: played.to });
      setFenText(chess.current.fen());
      setNote(resultNote(chess.current, you));
      if (sound) playSound(played.captured ? "capture" : chess.current.isCheckmate() ? "mate" : "move");
      setVersion((value) => value + 1);
    });
  }, [version, analysis, you, level, sound]);

  useEffect(() => {
    const id = ++evalToken.current;
    const fen = chess.current.fen();
    engineGo(fen, { depth: 6, movetime: 220, skill: 20 }).then((result) => {
      if (id !== evalToken.current) return;
      setScore({ cp: result.cp, mate: result.mate });
    });
  }, [version]);

  function refresh(text: string) {
    setFenText(chess.current.fen());
    setNote(text);
    setVersion((value) => value + 1);
  }

  function onMove(from: string, to: string, promotion?: "q" | "r" | "b" | "n") {
    if (thinking) return;
    if (!analysis && (over || chess.current.turn() !== you)) return;
    const played = playUci(chess.current, from + to + (promotion ?? ""));
    if (!played) return;
    setLast({ from: played.from, to: played.to });
    if (sound) playSound(played.captured ? "capture" : chess.current.isCheckmate() ? "mate" : "move");
    refresh(resultNote(chess.current, you));
  }

  function takeback() {
    token.current += 1;
    if (!analysis && !thinking && chess.current.turn() === you && chess.current.history().length >= 2) {
      chess.current.undo();
      chess.current.undo();
    } else {
      chess.current.undo();
    }
    setLast(null);
    setThinking(false);
    refresh(resultNote(chess.current, you));
  }

  async function engineStep() {
    if (!analysis || over || thinking) return;
    setThinking(true);
    const fen = chess.current.fen();
    const result = await chooseEngineMove(fen, { depth: 5, movetime: 700, skill: 18 });
    if (chess.current.fen() !== fen) {
      setThinking(false);
      return;
    }
    const played = result.uci ? playUci(chess.current, result.uci) : null;
    if (played) setLast({ from: played.from, to: played.to });
    setThinking(false);
    refresh(resultNote(chess.current, you));
  }

  function loadFen() {
    try {
      const next = new Chess(fenText.trim());
      chess.current = next;
      token.current += 1;
      setLast(null);
      setThinking(false);
      refresh(resultNote(next, you));
    } catch {
      setNote("That FEN does not load.");
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNote("Copied.");
    } catch {
      setNote(text);
    }
  }

  const history = chess.current.history();

  return (
    <div className="stack">
      <div className="board-row">
        <EvalBar cp={score.cp} mate={score.mate} orientation={orientation} />
        <Board
          chess={chess.current}
          orientation={orientation}
          movable={!thinking && (analysis || (!over && chess.current.turn() === you))}
          lastMove={last}
          onMove={onMove}
        />
      </div>
      <div className="spread">
        <p>{thinking ? "Engine is thinking." : note}</p>
        <strong>{evalLabel(score.cp, score.mate)}</strong>
      </div>
      <div className="row">
        <button type="button" className="btn" onClick={takeback} disabled={history.length === 0}>Takeback</button>
        <button type="button" className="btn" onClick={engineStep} disabled={!analysis || over || thinking}>Engine move</button>
        <button type="button" className="btn" onClick={() => copy(chess.current.fen())}>Copy FEN</button>
        <button type="button" className="btn" onClick={() => copy(chess.current.pgn())}>Copy PGN</button>
      </div>
      <label className="stack">
        <span className="muted">FEN</span>
        <input value={fenText} onChange={(event) => setFenText(event.target.value)} spellCheck={false} />
      </label>
      <button type="button" className="btn" onClick={loadFen}>Load FEN</button>
      <div className="moves">
        {history.map((san, index) => (
          <span key={`${san}-${index}`}>{index % 2 === 0 ? `${Math.floor(index / 2) + 1}.` : ""} {san}</span>
        ))}
      </div>
    </div>
  );
}

function loadStart(fen?: string) {
  if (!fen) return new Chess();
  try {
    return new Chess(fen);
  } catch {
    return new Chess();
  }
}

function resultNote(chess: Chess, you: Side) {
  if (chess.isCheckmate()) return chess.turn() === you ? "Checkmate. The engine wins." : "Checkmate.";
  if (chess.isStalemate()) return "Stalemate.";
  if (chess.isDraw()) return "The game is drawn.";
  if (chess.inCheck()) return "Check.";
  return chess.turn() === you ? "Your move." : "Engine to move.";
}
