import { useEffect, useState, type ReactNode } from "react";
import { primeSounds } from "../lib/sound";
import { applyTheme, readTheme, type Theme } from "../lib/theme";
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

function ThemeToggle({
  theme,
  onToggle,
  className,
}: {
  theme: Theme;
  onToggle: () => void;
  className: string;
}) {
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      className={`btn quiet theme-toggle ${className}`}
      onClick={onToggle}
      aria-pressed={theme === "dark"}
      aria-label={next === "dark" ? "Switch to dark mode" : "Switch to light mode"}
    >
      <span className="theme-label-full">{theme === "dark" ? "Light mode" : "Dark mode"}</span>
      <span className="theme-label-short">{theme === "dark" ? "Light" : "Dark"}</span>
    </button>
  );
}

export function Shell({ path, children }: { path: string; children: ReactNode }) {
  const { progress, toggleSound } = useProgress();
  const [theme, setTheme] = useState<Theme>(() => readTheme());
  const boardPage = path === "/puzzles" || path.startsWith("/patterns/");

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  function toggleTheme() {
    setTheme((current) => (current === "dark" ? "light" : "dark"));
  }

  return (
    <div className={boardPage ? "app app-board" : "app"}>
      <header className="topbar">
        <div className="brand-row">
          <a className="brand" href="#/">
            <strong>Jacobo's Chess Lab</strong>
            <span>Train both sides</span>
          </a>
          <div className="brand-tools">
            <ThemeToggle theme={theme} onToggle={toggleTheme} className="theme-in-brand" />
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
          <ThemeToggle theme={theme} onToggle={toggleTheme} className="theme-in-nav" />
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
