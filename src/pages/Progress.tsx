import { useState } from "react";
import { THEME_LABELS, type Theme } from "../data/puzzles";
import { ENDGAMES } from "../data/endgames";
import { useProgress } from "../state/Progress";

export function ProgressPage() {
  const { progress, reset } = useProgress();
  const [arm, setArm] = useState(false);
  const themes = Object.keys(THEME_LABELS) as Theme[];
  const solved = progress.solved.length;
  const missed = progress.missed.length;
  return (
    <div className="stack">
      <div className="card stack">
        <span className="kicker">Progress</span>
        <h1>Rating {progress.rating}</h1>
        <div className="stats">
          <div className="stat"><b>{progress.streak}</b><span>Day streak</span></div>
          <div className="stat"><b>{progress.solvedToday}</b><span>Solved today</span></div>
          <div className="stat"><b>{solved}</b><span>Puzzles solved</span></div>
        </div>
        <RatingChart history={progress.history} />
        <p className="muted">The rating moves only in Rated Mix. A miss and a solve on the same puzzle count once each for the theme, and only the first visit changes the rating.</p>
      </div>
      <div className="card stack">
        <h2>Accuracy by theme</h2>
        <div className="bars">
          {themes.map((theme) => {
            const stat = progress.themes[theme] ?? { solved: 0, missed: 0 };
            const total = stat.solved + stat.missed;
            const pct = total ? Math.round((stat.solved / total) * 100) : 0;
            return (
              <div className="bar-row" key={theme}>
                <span>{THEME_LABELS[theme]}</span>
                <div className="track"><i style={{ width: `${pct}%` }} /></div>
                <span className="muted">{total ? `${pct}%` : "—"}</span>
              </div>
            );
          })}
        </div>
        <p className="muted">{missed} puzzles still missed.</p>
      </div>
      <div className="card stack">
        <h2>Endgames completed</h2>
        <div className="list">
          {ENDGAMES.map((endgame) => {
            const white = progress.endgames.includes(`${endgame.id}:w`);
            const black = progress.endgames.includes(`${endgame.id}:b`);
            return (
              <a key={endgame.id} className="item" href={`#/endgames/${endgame.id}`}>
                <strong>{endgame.title}</strong>
                <span className="muted">White {white ? "done" : "open"} · Black {black ? "done" : "open"}</span>
              </a>
            );
          })}
        </div>
        <button type="button" className="btn" onClick={() => (arm ? reset() : setArm(true))}>
          {arm ? "Confirm reset" : "Reset progress"}
        </button>
      </div>
    </div>
  );
}

function RatingChart({ history }: { history: number[] }) {
  const values = history.length ? history : [1200];
  const min = Math.min(...values) - 30;
  const max = Math.max(...values, min + 60) + 30;
  const width = 640;
  const height = 160;
  const points = values.map((value, index) => {
    const x = values.length === 1 ? width / 2 : (index / (values.length - 1)) * (width - 24) + 12;
    const y = height - 16 - ((value - min) / (max - min)) * (height - 32);
    return `${x},${y}`;
  });
  return (
    <svg className="chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Rating from ${values[0]} to ${values[values.length - 1]}`}>
      <polyline fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" points={points.join(" ")} />
    </svg>
  );
}
