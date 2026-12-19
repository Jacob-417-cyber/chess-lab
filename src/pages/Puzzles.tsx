import { useEffect, useMemo, useRef, useState } from "react";
import { PUZZLES, THEME_LABELS, sideOf, type Puzzle, type Theme } from "../data/puzzles";
import { other, type Side } from "../lib/chess";
import { openAnalysis } from "../lib/analyze";
import { TacticPlay } from "../components/TacticPlay";
import { FlipButton, SideSwitch } from "../components/SideSwitch";
import type { Orientation } from "../components/Board";
import { useProgress } from "../state/Progress";

type Mode = "rated" | "all" | "beginner" | "intermediate" | "advanced" | "missed";

function band(puzzle: Puzzle, mode: Mode) {
  if (mode === "beginner") return puzzle.rating < 1200;
  if (mode === "intermediate") return puzzle.rating >= 1200 && puzzle.rating < 1600;
  if (mode === "advanced") return puzzle.rating >= 1600;
  return true;
}

function pickRated(pool: Puzzle[], rating: number, solved: string[]) {
  const fresh = pool.filter((puzzle) => !solved.includes(puzzle.id));
  const source = fresh.length ? fresh : pool;
  const ranked = [...source].sort((a, b) => Math.abs(a.rating - rating) - Math.abs(b.rating - rating));
  const near = ranked.filter((puzzle) => Math.abs(puzzle.rating - rating) <= 160);
  const choices = (near.length ? near : ranked.slice(0, 8));
  return choices[Math.floor(Math.random() * choices.length)];
}

export function Puzzles() {
  const { progress, recordPuzzle } = useProgress();
  const [mode, setMode] = useState<Mode>("rated");
  const [theme, setTheme] = useState<Theme | "all">("all");
  const [toMove, setToMove] = useState<"all" | Side>("all");
  const [puzzleId, setPuzzleId] = useState<string | null>(null);
  const [bottom, setBottom] = useState<Side>("w");
  const [flip, setFlip] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [positionFen, setPositionFen] = useState<string | null>(null);
  const seen = useRef(new Set<string>());

  const missedKey = progress.missed.join("|");
  const pool = useMemo(() => {
    return PUZZLES.filter((puzzle) => {
      if (theme !== "all" && !puzzle.themes.includes(theme)) return false;
      if (toMove !== "all" && sideOf(puzzle.fen) !== toMove) return false;
      if (mode === "missed") return progress.missed.includes(puzzle.id);
      return band(puzzle, mode);
    });
  }, [mode, theme, toMove, missedKey, progress.missed]);

  const progressRef = useRef(progress);
  progressRef.current = progress;

  useEffect(() => {
    const current = progressRef.current;
    const nextPool = PUZZLES.filter((puzzle) => {
      if (theme !== "all" && !puzzle.themes.includes(theme)) return false;
      if (toMove !== "all" && sideOf(puzzle.fen) !== toMove) return false;
      if (mode === "missed") return current.missed.includes(puzzle.id);
      return band(puzzle, mode);
    });
    if (!nextPool.length) {
      setPuzzleId(null);
      return;
    }
    const next = mode === "rated" ? pickRated(nextPool, current.rating, current.solved) : nextPool[0];
    setPuzzleId(next.id);
  }, [mode, theme, toMove]);

  const puzzle = PUZZLES.find((item) => item.id === puzzleId) ?? null;

  useEffect(() => {
    if (!puzzle) return;
    setBottom(sideOf(puzzle.fen));
    setFlip(false);
    setPositionFen(puzzle.fen);
  }, [puzzle?.id]);

  function go(nextId: string | null, delta: number) {
    if (!pool.length) return;
    if (mode === "rated") {
      const choices = pool.filter((item) => item.id !== puzzle?.id);
      const next = pickRated(choices.length ? choices : pool, progress.rating, progress.solved);
      setPuzzleId(next.id);
      return;
    }
    const index = pool.findIndex((item) => item.id === nextId);
    const step = index < 0 ? 0 : (index + delta + pool.length) % pool.length;
    setPuzzleId(pool[step].id);
  }

  const solver: Side = puzzle ? sideOf(puzzle.fen) : "w";
  const orientation: Orientation = (flip ? other(bottom) : bottom) === "w" ? "white" : "black";

  function changeSide(side: Side) {
    setBottom(side);
    setFlip(false);
  }

  const sideControls = (
    <SideSwitch label="Bottom" side={bottom} onChange={changeSide} />
  );

  const analyze = () => openAnalysis(positionFen ?? puzzle?.fen ?? "", (flip ? other(bottom) : bottom));
  const primaryActions = (
    <>
      <button type="button" className="btn" onClick={() => puzzle && go(puzzle.id, -1)} disabled={!puzzle || mode === "rated"}>
        Previous
      </button>
      <button type="button" className="btn primary" onClick={() => puzzle && go(puzzle.id, 1)} disabled={!puzzle}>
        Next
      </button>
      <button type="button" className="btn" onClick={analyze} disabled={!puzzle}>
        Analyze
      </button>
    </>
  );
  const secondaryActions = (
    <>
      <FlipButton onFlip={() => setFlip((value) => !value)} />
      <button type="button" className="btn" onClick={() => setAttempt((value) => value + 1)} disabled={!puzzle}>
        Retry
      </button>
    </>
  );
  const actionButtons = (
    <>
      {secondaryActions}
      {primaryActions}
    </>
  );

  return (
    <div className="stage puzzle-stage">
      <div className="play-pane">
        <div className="play-side">
          <div className="spread">
            <strong className="play-side-title">Puzzles</strong>
            <span className="tag">{mode === "rated" ? `Rating ${progress.rating}` : `${pool.length} in view`}</span>
          </div>
          {puzzle && <p className="tag">Solving as {solver === "w" ? "White" : "Black"}</p>}
          {sideControls}
        </div>
        {puzzle ? (
          <TacticPlay
            key={`${puzzle.id}:${attempt}`}
            fen={puzzle.fen}
            moves={puzzle.moves}
            acceptAnyMate={puzzle.themes.includes("mate1")}
            orientation={orientation}
            sound={progress.sound}
            idea={puzzle.idea}
            onPosition={setPositionFen}
            toolbar={(
              <>
                <div className="row puzzle-toolbar">{primaryActions}</div>
                <div className="row puzzle-secondary">{secondaryActions}</div>
              </>
            )}
            onSolved={() => {
              const key = `${puzzle.id}:s`;
              if (seen.current.has(key)) return;
              seen.current.add(key);
              recordPuzzle({ id: puzzle.id, themes: puzzle.themes, rating: puzzle.rating, success: true, rated: mode === "rated" });
            }}
            onWrong={() => {
              const key = `${puzzle.id}:m`;
              if (seen.current.has(key)) return;
              seen.current.add(key);
              recordPuzzle({ id: puzzle.id, themes: puzzle.themes, rating: puzzle.rating, success: false, rated: mode === "rated" });
            }}
          />
        ) : (
          <div className="card">No puzzles in this filter. Try another theme or side.</div>
        )}
      </div>
      <aside className="panel">
        <div className="spread panel-heading">
          <h1>Puzzles</h1>
          <span className="tag">{mode === "rated" ? `Rating ${progress.rating}` : `${pool.length} in view`}</span>
        </div>
        {puzzle && <p className="tag panel-solver">Solving as {solver === "w" ? "White" : "Black"}</p>}
        <div className="panel-play-controls">
          {sideControls}
          <div className="row">{actionButtons}</div>
        </div>
        <div className="filters">
          <label>
            Set
            <select value={mode} onChange={(event) => setMode(event.target.value as Mode)}>
              <option value="rated">Rated Mix</option>
              <option value="all">All puzzles</option>
              <option value="beginner">Beginner, under 1200</option>
              <option value="intermediate">Intermediate, 1200–1600</option>
              <option value="advanced">Advanced, 1600+</option>
              <option value="missed">Retry missed</option>
            </select>
          </label>
          <label>
            Theme
            <select value={theme} onChange={(event) => setTheme(event.target.value as Theme | "all")}>
              <option value="all">All themes</option>
              {Object.entries(THEME_LABELS).map(([id, label]) => (
                <option key={id} value={id}>{label}</option>
              ))}
            </select>
          </label>
          <label>
            To move
            <select value={toMove} onChange={(event) => setToMove(event.target.value as "all" | Side)}>
              <option value="all">White and Black</option>
              <option value="w">White to move</option>
              <option value="b">Black to move</option>
            </select>
          </label>
        </div>
        {puzzle && (
          <div className="callout stack">
            <strong>{puzzle.id} · {puzzle.rating}</strong>
            <span className="muted">{puzzle.themes.map((item) => THEME_LABELS[item]).join(" · ")}</span>
          </div>
        )}
        <p className="muted">Drag a piece or click it, then click the square. The first hint marks the piece. The second shows the move.</p>
      </aside>
    </div>
  );
}
