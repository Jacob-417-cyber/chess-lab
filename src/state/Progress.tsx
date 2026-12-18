import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  expectedScore,
  freshProgress,
  loadProgress,
  localDay,
  previousDay,
  saveProgress,
  type Progress,
} from "../lib/storage";

type PuzzleResult = {
  id: string;
  themes: string[];
  rating: number;
  success: boolean;
  rated: boolean;
};

type Api = {
  progress: Progress;
  recordPuzzle: (result: PuzzleResult) => void;
  completeEndgame: (id: string, side: "w" | "b") => void;
  toggleSound: () => void;
  reset: () => void;
};

const Ctx = createContext<Api | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<Progress>(() => loadProgress());

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  const api = useMemo<Api>(() => {
    return {
      progress,
      toggleSound: () => setProgress((current) => ({ ...current, sound: !current.sound })),
      reset: () => setProgress(freshProgress()),
      completeEndgame: (id, side) => {
        const key = `${id}:${side}`;
        setProgress((current) => (current.endgames.includes(key) ? current : { ...current, endgames: [...current.endgames, key] }));
      },
      recordPuzzle: ({ id, themes, rating, success, rated }) => {
        setProgress((current) => {
          const next: Progress = {
            ...current,
            solved: [...current.solved],
            missed: [...current.missed],
            rated: [...current.rated],
            history: [...current.history],
            themes: { ...current.themes },
          };
          const today = localDay();
          if (next.today !== today) {
            next.today = today;
            next.solvedToday = 0;
          }
          const firstMiss = !success && !next.missed.includes(id) && !next.solved.includes(id);
          const firstSolve = success && !next.solved.includes(id);
          if (firstMiss) {
            next.missed.push(id);
            for (const theme of themes) {
              const stat = next.themes[theme] ?? { solved: 0, missed: 0 };
              next.themes[theme] = { ...stat, missed: stat.missed + 1 };
            }
          }
          if (firstSolve) {
            next.solved.push(id);
            next.missed = next.missed.filter((item) => item !== id);
            next.solvedToday += 1;
            if (next.lastDay !== today) {
              next.streak = next.lastDay === previousDay(today) ? next.streak + 1 : 1;
              next.lastDay = today;
            }
            for (const theme of themes) {
              const stat = next.themes[theme] ?? { solved: 0, missed: 0 };
              next.themes[theme] = { ...stat, solved: stat.solved + 1 };
            }
          }
          if (rated && !next.rated.includes(id) && (firstMiss || firstSolve)) {
            next.rated.push(id);
            const score = success ? 1 : 0;
            next.rating = Math.max(100, Math.round(next.rating + 24 * (score - expectedScore(next.rating, rating))));
            next.history.push(next.rating);
            if (next.history.length > 48) next.history = next.history.slice(-48);
          }
          return next;
        });
      },
    };
  }, [progress]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useProgress() {
  const value = useContext(Ctx);
  if (!value) throw new Error("Progress is unavailable");
  return value;
}
