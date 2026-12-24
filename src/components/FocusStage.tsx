import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

export function FocusStage({
  active,
  onExit,
  children,
}: {
  active: boolean;
  onExit: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onExit();
      }
    };
    window.addEventListener("keydown", onKey);
    const root = document.documentElement;
    root.classList.add("focus-lock");
    return () => {
      window.removeEventListener("keydown", onKey);
      root.classList.remove("focus-lock");
    };
  }, [active, onExit]);

  if (!active) return null;

  return createPortal(
    <div className="focus-overlay" role="dialog" aria-modal="true" aria-label="Focus mode">
      <button type="button" className="focus-exit" onClick={onExit} aria-label="Exit focus mode">
        Exit
      </button>
      <div className="focus-board">{children}</div>
    </div>,
    document.body,
  );
}
