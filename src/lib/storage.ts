export type ThemeStat = { solved: number; missed: number };

export type Progress = {
  rating: number;
  history: number[];
  solved: string[];
  missed: string[];
  rated: string[];
  themes: Record<string, ThemeStat>;
  endgames: string[];
  streak: number;
  lastDay: string;
  today: string;
  solvedToday: number;
  sound: boolean;
};

const KEY = "jacobos-chess-lab-v1";

export function localDay(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function previousDay(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() - 1);
  return localDay(date);
}

export function freshProgress(): Progress {
  const today = localDay();
  return {
    rating: 1200,
    history: [1200],
    solved: [],
    missed: [],
    rated: [],
    themes: {},
    endgames: [],
    streak: 0,
    lastDay: "",
    today,
    solvedToday: 0,
    sound: true,
  };
}

export function loadProgress(): Progress {
  const base = freshProgress();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<Progress>;
    const next: Progress = {
      ...base,
      ...parsed,
      history: Array.isArray(parsed.history) ? parsed.history.filter((n) => typeof n === "number") : base.history,
      solved: Array.isArray(parsed.solved) ? parsed.solved : [],
      missed: Array.isArray(parsed.missed) ? parsed.missed : [],
      rated: Array.isArray(parsed.rated) ? parsed.rated : [],
      themes: parsed.themes && typeof parsed.themes === "object" ? parsed.themes : {},
      endgames: Array.isArray(parsed.endgames) ? parsed.endgames : [],
    };
    const today = localDay();
    if (next.today !== today) {
      next.today = today;
      next.solvedToday = 0;
    }
    return next;
  } catch {
    return base;
  }
}

export function saveProgress(progress: Progress) {
  localStorage.setItem(KEY, JSON.stringify(progress));
}

export function expectedScore(user: number, puzzle: number) {
  return 1 / (1 + 10 ** ((puzzle - user) / 400));
}
