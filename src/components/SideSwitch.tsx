import type { Side } from "../lib/chess";
import { pieceSrc } from "./Board";

export function SideSwitch({
  side,
  label,
  onChange,
}: {
  side: Side;
  label: string;
  onChange: (side: Side) => void;
}) {
  return (
    <div className="row">
      <span className="muted">{label}</span>
      <div className="switch" role="group" aria-label={label}>
        <button type="button" aria-pressed={side === "w"} onClick={() => onChange("w")}>
          <img alt="" src={pieceSrc("w", "k")} /> White
        </button>
        <button type="button" aria-pressed={side === "b"} onClick={() => onChange("b")}>
          <img alt="" src={pieceSrc("b", "k")} /> Black
        </button>
      </div>
    </div>
  );
}

export function FlipButton({ onFlip }: { onFlip: () => void }) {
  return (
    <button type="button" className="btn quiet" onClick={onFlip}>
      Flip
    </button>
  );
}
