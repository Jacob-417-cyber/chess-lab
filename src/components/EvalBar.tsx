import type { Orientation } from "./Board";

export function evalLabel(cp: number, mate: number | null) {
  if (mate === null) {
    const pawns = cp / 100;
    const text = Math.abs(pawns).toFixed(1);
    return pawns > 0 ? `+${text}` : pawns < 0 ? `-${text}` : "0.0";
  }
  if (mate === 0) return "0.0";
  return mate > 0 ? `+M${mate}` : `-M${Math.abs(mate)}`;
}

export function EvalBar({ cp, mate, orientation }: { cp: number; mate: number | null; orientation: Orientation }) {
  let white = 0.5;
  if (mate !== null) white = mate > 0 ? 0.97 : mate < 0 ? 0.03 : 0.5;
  else white = 1 / (1 + Math.exp(-cp / 280));
  white = Math.min(0.97, Math.max(0.03, white));
  return (
    <div className={`eval ${orientation}`} aria-hidden="true">
      <i style={{ height: `${white * 100}%` }} />
    </div>
  );
}
