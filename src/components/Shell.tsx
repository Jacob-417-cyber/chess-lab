import type { ReactNode } from "react";
import { useProgress } from "../state/Progress";

const LINKS = [
  ["/", "Home"],
  ["/puzzles", "Puzzles"],
  ["/endgames", "Endgames"],
  ["/patterns", "Patterns"],
  ["/openings", "Openings"],
  ["/play", "Play"],
  ["/progress", "Progress"],
];

export function Shell({ path, children }: { path: string; children: ReactNode }) {
  const { progress, toggleSound } = useProgress();
  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href="#/">
          <strong>Jacobo's Chess Lab</strong>
          <span>Train both sides</span>
        </a>
        <nav className="nav">
          {LINKS.map(([href, label]) => {
            const active = href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);
            return (
              <a key={href} href={`#${href}`} className={active ? "active" : ""}>
                {label}
              </a>
            );
          })}
          <button type="button" className="btn quiet" onClick={toggleSound} aria-pressed={progress.sound}>
            {progress.sound ? "Sound on" : "Sound off"}
          </button>
        </nav>
      </header>
      <main className="main">{children}</main>
      <footer className="footer">
        Pieces by Cburnett, via Wikimedia Commons and Lichess, CC BY-SA 3.0. Rating {progress.rating}. Streak {progress.streak}.
      </footer>
    </div>
  );
}
