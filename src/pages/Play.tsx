import { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { Board, type Orientation } from "../components/Board";
import { EvalBar, evalLabel } from "../components/EvalBar";
import { FocusStage } from "../components/FocusStage";
import { PostGame } from "../components/PostGame";
import { FlipButton, SideSwitch } from "../components/SideSwitch";
import { openAnalysis } from "../lib/analyze";
import { other, playUci, sideOfFen, type Side } from "../lib/chess";
import { chooseEngineMove } from "../lib/engineMove";
import { engineGo } from "../lib/engineClient";
import { fromVerbose, loadFen, replayLine, sameLine, snapshotLine, type LineMove } from "../lib/line";
import { readEvalBarVisible, saveEvalBarVisible } from "../lib/prefs";
import { reviewGame, type EvalSnap, type GameReview } from "../lib/review";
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
  const [showEval, setShowEval] = useState(readEvalBarVisible);
  const [focus, setFocus] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const orientation: Orientation = (flip ? other(you) : you) === "w" ? "white" : "black";

  function toggleEval() {
    setShowEval((current) => {
      const next = !current;
      saveEvalBarVisible(next);
      return next;
    });
  }

  function startNewGame() {
    setFocus(false);
    setNonce((value) => value + 1);
  }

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
        showEval={showEval}
        onToggleEval={toggleEval}
        focus={focus}
        onToggleFocus={() => setFocus((value) => !value)}
        onExitFocus={() => setFocus(false)}
        onNewGame={startNewGame}
        onOverChange={setGameOver}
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
          <button type="button" className="btn" onClick={startNewGame}>New game</button>
          <button type="button" className="choice" aria-pressed={analysis} onClick={() => setAnalysis((value) => !value)}>
            Analysis
          </button>
        </div>
        <div className="row">
          <button type="button" className="choice" aria-pressed={showEval} onClick={toggleEval}>
            {showEval ? "Eval bar on" : "Eval bar off"}
          </button>
          <button type="button" className="choice" aria-pressed={focus} onClick={() => setFocus((value) => !value)} disabled={gameOver && !focus}>
            {focus ? "Exit focus" : "Focus mode"}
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
  showEval,
  onToggleEval,
  focus,
  onToggleFocus,
  onExitFocus,
  onNewGame,
  onOverChange,
}: {
  you: Side;
  level: (typeof LEVELS)[number];
  analysis: boolean;
  orientation: Orientation;
  sound: boolean;
  startFen?: string;
  showEval: boolean;
  onToggleEval: () => void;
  focus: boolean;
  onToggleFocus: () => void;
  onExitFocus: () => void;
  onNewGame: () => void;
  onOverChange: (over: boolean) => void;
}) {
  const chess = useRef(loadFen(startFen));
  const token = useRef(0);
  const evalToken = useRef(0);
  const evals = useRef<EvalSnap[]>([]);
  const summaryRef = useRef<HTMLDivElement>(null);
  const originalLine = useRef<LineMove[]>([]);
  const [version, setVersion] = useState(0);
  const [thinking, setThinking] = useState(false);
  const [last, setLast] = useState<{ from: string; to: string } | null>(null);
  const [note, setNote] = useState("Your move.");
  const [fenText, setFenText] = useState(chess.current.fen());
  const [score, setScore] = useState<{ cp: number; mate: number | null }>({ cp: 0, mate: null });
  const [reviewing, setReviewing] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [savedReview, setSavedReview] = useState<GameReview | null>(null);
  const [line, setLine] = useState<LineMove[]>([]);
  const [ply, setPly] = useState(0);

  const over = chess.current.isGameOver();
  const branched = reviewing && !sameLine(line, originalLine.current);

  useEffect(() => {
    if (analysis || reviewing || chess.current.isGameOver() || chess.current.turn() === you) return;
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
  }, [version, analysis, reviewing, you, level, sound]);

  useEffect(() => {
    const id = ++evalToken.current;
    const fen = chess.current.fen();
    engineGo(fen, { depth: 6, movetime: 220, skill: 20 }).then((result) => {
      if (id !== evalToken.current) return;
      setScore({ cp: result.cp, mate: result.mate });
      const next = evals.current.filter((item) => item.fen !== fen);
      next.push({ fen, cp: result.cp, mate: result.mate });
      evals.current = next;
    });
  }, [version]);

  useEffect(() => {
    onOverChange(over);
    return () => onOverChange(false);
  }, [over, onOverChange]);

  useEffect(() => {
    if (over && focus) onExitFocus();
  }, [over, focus, onExitFocus]);

  useEffect(() => {
    if (!over || reviewing || focus) return;
    summaryRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [over, reviewing, focus]);

  useEffect(() => {
    if (!over || reviewing) return;
    setSavedReview(reviewGame(chess.current, you, analysis, evals.current));
  }, [over, reviewing, version, score, you, analysis]);

  useEffect(() => {
    if (!reviewing) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goToPly(ply - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goToPly(ply + 1);
      } else if (event.key === "Home") {
        event.preventDefault();
        goToPly(0);
      } else if (event.key === "End") {
        event.preventDefault();
        goToPly(line.length);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reviewing, ply, line, startFen, you, branched]);

  function refresh(text: string) {
    setFenText(chess.current.fen());
    setNote(text);
    setVersion((value) => value + 1);
  }

  function showPosition(nextLine: LineMove[], nextPly: number, nextBranched = !sameLine(nextLine, originalLine.current)) {
    const clamped = Math.max(0, Math.min(nextPly, nextLine.length));
    chess.current = replayLine(startFen, nextLine, clamped);
    token.current += 1;
    setThinking(false);
    setLine(nextLine);
    setPly(clamped);
    const previous = clamped > 0 ? nextLine[clamped - 1] : null;
    setLast(previous ? { from: previous.from, to: previous.to } : null);
    refresh(reviewNote(chess.current, you, analysis, clamped, nextLine.length, nextBranched));
  }

  function goToPly(nextPly: number) {
    if (!reviewing) return;
    showPosition(line, nextPly, branched);
  }

  function enterReview() {
    const moves = snapshotLine(chess.current);
    originalLine.current = moves;
    setReviewing(true);
    setSummaryOpen(false);
    showPosition(moves, moves.length, false);
  }

  function restoreOriginal() {
    showPosition(originalLine.current, originalLine.current.length, false);
  }

  function onMove(from: string, to: string, promotion?: "q" | "r" | "b" | "n") {
    if (thinking) return;
    if (!reviewing && !analysis && (over || chess.current.turn() !== you)) return;
    const played = playUci(chess.current, from + to + (promotion ?? ""));
    if (!played) return;
    setLast({ from: played.from, to: played.to });
    if (sound) playSound(played.captured ? "capture" : chess.current.isCheckmate() ? "mate" : "move");
    if (reviewing) {
      const step = fromVerbose(played);
      const upcoming = line[ply];
      if (upcoming && upcoming.uci === step.uci) {
        showPosition(line, ply + 1, branched);
        return;
      }
      const nextLine = line.slice(0, ply).concat(step);
      showPosition(nextLine, nextLine.length);
      return;
    }
    refresh(resultNote(chess.current, you));
  }

  function takeback() {
    token.current += 1;
    if (reviewing) {
      goToPly(ply - 1);
      return;
    }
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

  function loadFenPosition() {
    try {
      const next = new Chess(fenText.trim());
      chess.current = next;
      token.current += 1;
      evals.current = [];
      setLast(null);
      setThinking(false);
      setReviewing(false);
      setSummaryOpen(false);
      setSavedReview(null);
      setLine([]);
      setPly(0);
      originalLine.current = [];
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
  const liveReview = over && !reviewing ? reviewGame(chess.current, you, analysis, evals.current) : null;
  const shownReview = reviewing ? (summaryOpen ? savedReview : null) : liveReview;
  const board = (
    <Board
      chess={chess.current}
      orientation={orientation}
      movable={!thinking && (reviewing || analysis || (!over && chess.current.turn() === you))}
      lastMove={last}
      onMove={onMove}
    />
  );

  return (
    <div className="stack">
      <FocusStage active={focus && !over} onExit={onExitFocus}>
        {board}
      </FocusStage>
      {(!focus || over) && (
        <>
          <div className={`board-row${showEval ? "" : " no-eval"}`}>
            {showEval && <EvalBar cp={score.cp} mate={score.mate} orientation={orientation} />}
            {board}
          </div>
          <div className="row play-view-tools">
            <button type="button" className="choice" aria-pressed={showEval} onClick={onToggleEval}>
              {showEval ? "Eval bar on" : "Eval bar off"}
            </button>
            <button type="button" className="choice" aria-pressed={false} onClick={onToggleFocus} disabled={over}>
              Focus mode
            </button>
          </div>
          <div className="spread">
            <p>{thinking ? "Engine is thinking." : note}</p>
            <strong>{evalLabel(score.cp, score.mate)}</strong>
          </div>
          {reviewing && (
            <>
              <div className="row review-nav">
                <button type="button" className="btn" onClick={() => goToPly(0)} disabled={ply === 0}>Start</button>
                <button type="button" className="btn" onClick={() => goToPly(ply - 1)} disabled={ply === 0}>Previous</button>
                <button type="button" className="btn" onClick={() => goToPly(ply + 1)} disabled={ply >= line.length}>Next</button>
                <button type="button" className="btn" onClick={() => goToPly(line.length)} disabled={ply >= line.length}>End</button>
              </div>
              <div className="row">
                <button type="button" className="btn quiet" onClick={() => setSummaryOpen((value) => !value)}>
                  {summaryOpen ? "Hide summary" : "Game summary"}
                </button>
                {(branched || ply !== originalLine.current.length) && (
                  <button type="button" className="btn" onClick={restoreOriginal}>Original game</button>
                )}
              </div>
            </>
          )}
          {shownReview && (
            <div ref={summaryRef}>
              <PostGame
                review={shownReview}
                onReview={reviewing ? () => setSummaryOpen(false) : enterReview}
                onAnalyze={() => openAnalysis(chess.current.fen(), you)}
                onNewGame={onNewGame}
              />
            </div>
          )}
          <GameTools
            history={history}
            fenText={fenText}
            analysis={analysis}
            over={over}
            thinking={thinking}
            reviewing={reviewing}
            line={line}
            ply={ply}
            onFenText={setFenText}
            onTakeback={takeback}
            onEngineStep={engineStep}
            onCopyFen={() => copy(chess.current.fen())}
            onCopyPgn={() => copy(reviewing ? replayLine(startFen, line, line.length).pgn() : chess.current.pgn())}
            onLoadFen={loadFenPosition}
            onJump={goToPly}
          />
        </>
      )}
    </div>
  );
}

function GameTools({
  history,
  fenText,
  analysis,
  over,
  thinking,
  reviewing,
  line,
  ply,
  onFenText,
  onTakeback,
  onEngineStep,
  onCopyFen,
  onCopyPgn,
  onLoadFen,
  onJump,
}: {
  history: string[];
  fenText: string;
  analysis: boolean;
  over: boolean;
  thinking: boolean;
  reviewing: boolean;
  line: LineMove[];
  ply: number;
  onFenText: (value: string) => void;
  onTakeback: () => void;
  onEngineStep: () => void;
  onCopyFen: () => void;
  onCopyPgn: () => void;
  onLoadFen: () => void;
  onJump: (ply: number) => void;
}) {
  return (
    <>
      <div className="row">
        <button type="button" className="btn" onClick={onTakeback} disabled={reviewing ? ply === 0 : history.length === 0}>Takeback</button>
        <button type="button" className="btn" onClick={onEngineStep} disabled={!analysis || over || thinking || reviewing}>Engine move</button>
        <button type="button" className="btn" onClick={onCopyFen}>Copy FEN</button>
        <button type="button" className="btn" onClick={onCopyPgn}>Copy PGN</button>
      </div>
      <label className="stack">
        <span className="muted">FEN</span>
        <input value={fenText} onChange={(event) => onFenText(event.target.value)} spellCheck={false} />
      </label>
      <button type="button" className="btn" onClick={onLoadFen}>Load FEN</button>
      <div className="moves">
        {reviewing
          ? line.map((move, index) => (
              <button
                key={`${move.uci}-${index}`}
                type="button"
                className={`move-jump${index + 1 === ply ? " current" : ""}${index + 1 > ply ? " ahead" : ""}`}
                onClick={() => onJump(index + 1)}
              >
                {index % 2 === 0 ? `${Math.floor(index / 2) + 1}.` : ""} {move.san}
              </button>
            ))
          : history.map((san, index) => (
              <span key={`${san}-${index}`}>{index % 2 === 0 ? `${Math.floor(index / 2) + 1}.` : ""} {san}</span>
            ))}
      </div>
    </>
  );
}

function resultNote(chess: Chess, you: Side) {
  if (chess.isCheckmate()) return chess.turn() === you ? "Checkmate. The engine wins." : "Checkmate.";
  if (chess.isStalemate()) return "Stalemate.";
  if (chess.isDraw()) return "The game is drawn.";
  if (chess.inCheck()) return "Check.";
  return chess.turn() === you ? "Your move." : "Engine to move.";
}

function reviewNote(chess: Chess, you: Side, analysis: boolean, ply: number, length: number, branched: boolean) {
  const result = reviewResult(chess, you, analysis);
  if (branched) {
    if (chess.isGameOver()) return `${result} Exploring a new line. Restore the original game whenever you like.`;
    return "Exploring a new line. Play either side, step through the moves, or restore the original game.";
  }
  if (ply === 0) return "Start of the game. Step forward, or play a different first move.";
  if (ply === length && chess.isGameOver()) return `${result} Review the game, or step back and try another move.`;
  if (chess.inCheck()) return "Check. Step through the game or play a different move from here.";
  return "Reviewing. Step through the game or play a different move from here.";
}

function reviewResult(chess: Chess, you: Side, analysis: boolean) {
  if (chess.isCheckmate()) {
    if (analysis) return `${chess.turn() === "w" ? "Black" : "White"} wins by checkmate.`;
    return chess.turn() === you ? "Checkmate. The engine wins." : "Checkmate.";
  }
  if (chess.isStalemate()) return "Stalemate.";
  if (chess.isDraw()) return "The game is drawn.";
  return resultNote(chess, you);
}
