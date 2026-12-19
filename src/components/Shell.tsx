import type { ReactNode } from "react";
import { primeSounds } from "../lib/sound";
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
  const boardPage = path === "/puzzles" || path.startsWith("/patterns/");
  return (
    <div className={boardPage ? "app app-board" : "app"}>
      <header className="topbar">
        <div className="brand-row">
          <a className="brand" href="#/">
            <strong>Jacobo's Chess Lab</strong>
            <span>Train both sides</span>
          </a>
          <button
            type="button"
            className="btn quiet sound-toggle sound-in-brand"
            onClick={() => {
              primeSounds();
              toggleSound();
            }}
            aria-pressed={progress.sound}
          >
            {progress.sound ? "Sound on" : "Sound off"}
          </button>
        </div>
        <nav className="nav">
          {LINKS.map(([href, label]) => {
            const active = href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);
            return (
              <a key={href} href={`#${href}`} className={active ? "active" : ""}>
                {label}
              </a>
            );
          })}
          <button
            type="button"
            className="btn quiet sound-toggle sound-in-nav"
            onClick={() => {
              primeSounds();
              toggleSound();
            }}
            aria-pressed={progress.sound}
          >
            {progress.sound ? "Sound on" : "Sound off"}
          </button>
        </nav>
      </header>
      <main className={boardPage ? "main main-board" : "main"}>{children}</main>
      <footer className="footer">
        Pieces by Cburnett, via Wikimedia Commons and Lichess, CC BY-SA 3.0. Sounds from the Lichess Standard set. Rating {progress.rating}. Streak {progress.streak}.
      </footer>
    </div>
  );
}
