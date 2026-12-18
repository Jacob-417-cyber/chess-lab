import { PUZZLES } from "../data/puzzles";
import { ENDGAMES } from "../data/endgames";
import { OPENINGS } from "../data/openings";
import { useProgress } from "../state/Progress";

export function Home() {
  const { progress } = useProgress();
  return (
    <div className="stack">
      <div className="card stack">
        <span className="kicker">Jacobo's Chess Lab</span>
        <h1>A board for both colors.</h1>
        <p className="lede">
          Unlimited tactics, the endgames that decide games, and the openings worth knowing. Every exercise can be played from White or from Black, and the board turns so your side sits at the bottom.
        </p>
        <div className="stats">
          <div className="stat"><b>{progress.rating}</b><span>Puzzle rating</span></div>
          <div className="stat"><b>{progress.streak}</b><span>Day streak</span></div>
          <div className="stat"><b>{progress.solvedToday}</b><span>Solved today</span></div>
        </div>
      </div>
      <div className="home-grid">
        <div className="home-links">
          <a href="#/puzzles"><strong>Puzzles</strong><span className="muted">{PUZZLES.length} tactics, both sides to move</span></a>
          <a href="#/endgames"><strong>Endgames</strong><span className="muted">{ENDGAMES.length} drills, attack or defend</span></a>
          <a href="#/patterns"><strong>Mate patterns</strong><span className="muted">Seven pictures, both colors</span></a>
          <a href="#/openings"><strong>Openings</strong><span className="muted">{OPENINGS.length} lines for White and Black</span></a>
          <a href="#/play"><strong>Play the engine</strong><span className="muted">Beginner, club, or strong</span></a>
          <a href="#/progress"><strong>Progress</strong><span className="muted">Rating, themes, and streak</span></a>
        </div>
        <div className="card stack">
          <h2>How a session works</h2>
          <p>Choose White or Black before you start. That side goes to the bottom and the coordinates follow. Flip only turns the view.</p>
          <p>Puzzles open already facing the solver. Rated Mix is the only place the rating moves. Hints mark the piece first, then the square.</p>
        </div>
      </div>
    </div>
  );
}
