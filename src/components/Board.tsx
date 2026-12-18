import { useEffect, useState } from "react";
import { Chess, type Square } from "chess.js";
import { isPromotion } from "../lib/chess";

export type Orientation = "white" | "black";

type Props = {
  chess: Chess;
  orientation: Orientation;
  movable: boolean;
  lastMove?: { from: string; to: string } | null;
  hintSquares?: string[];
  onMove: (from: string, to: string, promotion?: "q" | "r" | "b" | "n") => void;
};

const FILES = "abcdefgh";

export function pieceSrc(color: string, type: string) {
  const letter = { p: "P", n: "N", b: "B", r: "R", q: "Q", k: "K" }[type] ?? "P";
  return `${import.meta.env.BASE_URL}pieces/${color}${letter}.svg`;
}

export function Board({ chess, orientation, movable, lastMove, hintSquares = [], onMove }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const [ghost, setGhost] = useState<{ x: number; y: number; size: number; src: string } | null>(null);
  const [dragFrom, setDragFrom] = useState<string | null>(null);
  const [promo, setPromo] = useState<{ from: string; to: string; color: "w" | "b" } | null>(null);
  const fen = chess.fen();

  useEffect(() => {
    setSelected(null);
    setGhost(null);
    setDragFrom(null);
    setPromo(null);
  }, [fen, orientation]);

  const files = orientation === "white" ? FILES : FILES.split("").reverse().join("");
  const ranks = orientation === "white" ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  const turn = chess.turn();
  const king = chess.inCheck() ? findKing(chess) : null;
  const targets = new Map<string, boolean>();
  if (selected && movable) {
    for (const move of chess.moves({ square: selected as Square, verbose: true })) {
      targets.set(move.to, Boolean(move.captured));
    }
  }

  function tryMove(from: string, to: string) {
    if (!movable || chess.turn() !== turn) return;
    const legal = chess.moves({ square: from as Square, verbose: true }).some((move) => move.to === to);
    if (!legal) {
      const piece = chess.get(to as Square);
      if (piece && piece.color === turn) setSelected(to);
      else setSelected(null);
      return;
    }
    if (isPromotion(chess, from, to)) {
      const piece = chess.get(from as Square);
      setPromo({ from, to, color: piece?.color ?? "w" });
      setSelected(null);
      return;
    }
    setSelected(null);
    onMove(from, to);
  }

  function onPointerDown(event: React.PointerEvent<HTMLButtonElement>, square: string) {
    if (!movable || promo) return;
    const piece = chess.get(square as Square);
    if (!piece || piece.color !== turn) {
      if (selected) tryMove(selected, square);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragFrom(square);
    setSelected(square);
    event.currentTarget.dataset.startX = String(event.clientX);
    event.currentTarget.dataset.startY = String(event.clientY);
    event.currentTarget.dataset.size = String(rect.width);
    event.currentTarget.dataset.moved = "0";
  }

  function onPointerMove(event: React.PointerEvent<HTMLButtonElement>, square: string) {
    if (dragFrom !== square) return;
    const startX = Number(event.currentTarget.dataset.startX ?? event.clientX);
    const startY = Number(event.currentTarget.dataset.startY ?? event.clientY);
    if (Math.hypot(event.clientX - startX, event.clientY - startY) < 6) return;
    event.currentTarget.dataset.moved = "1";
    const piece = chess.get(square as Square);
    if (!piece) return;
    setGhost({
      x: event.clientX,
      y: event.clientY,
      size: Number(event.currentTarget.dataset.size ?? 48),
      src: pieceSrc(piece.color, piece.type),
    });
  }

  function onPointerUp(event: React.PointerEvent<HTMLButtonElement>, square: string) {
    if (dragFrom !== square) return;
    const moved = event.currentTarget.dataset.moved === "1";
    setGhost(null);
    setDragFrom(null);
    if (!moved) {
      if (selected === square) return;
      setSelected(square);
      return;
    }
    const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-square]");
    const target = hit?.getAttribute("data-square");
    if (target) tryMove(square, target);
  }

  return (
    <div className="diagram">
      <div className="diagram-body">
        <div className="ranks" aria-hidden="true">
          {ranks.map((rank) => (
            <span key={rank}>{rank}</span>
          ))}
        </div>
        <div className="grid" onContextMenu={(event) => event.preventDefault()}>
          {ranks.flatMap((rank) =>
            files.split("").map((file) => {
              const square = `${file}${rank}`;
              const fileIndex = file.charCodeAt(0) - 97;
              const dark = (fileIndex + rank) % 2 === 1;
              const piece = chess.get(square as Square);
              const classes = [
                "sq",
                dark ? "dark" : "light",
                lastMove && (lastMove.from === square || lastMove.to === square) ? "last" : "",
                king === square ? "check" : "",
                hintSquares.includes(square) ? "hint" : "",
                selected === square ? "selected" : "",
              ]
                .filter(Boolean)
                .join(" ");
              const capture = targets.get(square);
              return (
                <button
                  key={square}
                  type="button"
                  className={classes}
                  data-square={square}
                  aria-label={square}
                  onPointerDown={(event) => onPointerDown(event, square)}
                  onPointerMove={(event) => onPointerMove(event, square)}
                  onPointerUp={(event) => onPointerUp(event, square)}
                >
                  {capture !== undefined && <i className={capture ? "dot capture" : "dot"} />}
                  {piece && ghost?.src && dragFrom === square ? null : piece ? (
                    <img className="piece" alt="" draggable={false} src={pieceSrc(piece.color, piece.type)} />
                  ) : null}
                </button>
              );
            }),
          )}
          {promo && (
            <div className="promo">
              <div role="group" aria-label="Choose a piece">
                {(["q", "r", "b", "n"] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => {
                      const choice = promo;
                      setPromo(null);
                      onMove(choice.from, choice.to, type);
                    }}
                  >
                    <img alt={type} src={pieceSrc(promo.color, type)} />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="files" aria-hidden="true">
        <span />
        {files.split("").map((file) => (
          <span key={file}>{file}</span>
        ))}
      </div>
      {ghost && (
        <div className="ghost" style={{ left: ghost.x, top: ghost.y, width: ghost.size, height: ghost.size }}>
          <img alt="" src={ghost.src} />
        </div>
      )}
    </div>
  );
}

function findKing(chess: Chess) {
  const turn = chess.turn();
  for (const row of chess.board()) {
    for (const piece of row) {
      if (piece && piece.type === "k" && piece.color === turn) return piece.square;
    }
  }
  return null;
}
