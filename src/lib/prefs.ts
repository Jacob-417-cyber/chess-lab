const EVAL_KEY = "jacobos-chess-lab-eval-bar";

export function readEvalBarVisible(): boolean {
  try {
    const stored = localStorage.getItem(EVAL_KEY);
    if (stored === "0") return false;
    if (stored === "1") return true;
  } catch {
    /* private mode can block storage */
  }
  return true;
}

export function saveEvalBarVisible(visible: boolean) {
  try {
    localStorage.setItem(EVAL_KEY, visible ? "1" : "0");
  } catch {
    /* ignore quota / private mode */
  }
}
