import { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { OPENINGS, openingById, type Opening } from "../data/openings";
import { Board, type Orientation } from "../components/Board";
import { FlipButton, SideSwitch } from "../components/SideSwitch";
import { other, playSan, playUci, sanToSquares, type Side } from "../lib/chess";
import { playSound } from "../lib/sound";
import { useProgress } from "../state/Progress";

export function OpeningList() {
  const groups = ["Principles", "Traps", "Openings"] as const;
  return (
    <div className="stack">
      <div className="card stack">
        <span className="kicker">Opening trainer</span>
        <h1>The same line from either chair.</h1>
        <p>Pick White or Black. You play that color from the starting position, and the coach plays the other. A wrong move is taken back, then the piece and the square are marked.</p>
      </div>
      {groups.map((group) => (
        <section key={group} className="stack">
          <h2>{group}</h2>
          <div className="list">
            {OPENINGS.filter((item) => item.group === group).map((item) => (
              <a key={item.id} className="item" href={`#/openings/${item.id}`}>
                <strong>{item.title}</strong>
                <span className="muted">{item.summary}</span>
              </a>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function OpeningDrill({ id }: { id: string }) {
  const opening = openingById(id);
  const { progress } = useProgress();
  const [you, setYou] = useState<Side>("w");
  const [flip, setFlip] = useState(false);
  const [nonce, setNonce] = useState(0);
  if (!opening) return <div className="card stack"><h1>That line is not in the lab.</h1><a href="#/openings">Back</a></div>;
  const orientation: Orientation = (flip ? other(you) : you) === "w" ? "white" : "black";
  return (
    <div className="stage">
      <Line key={`${opening.id}:${you}:${nonce}`} opening={opening} side={you} orientation={orientation} sound={progress.sound} />
      <aside className="panel">
        <a className="muted" href="#/openings">All openings</a>
        <h1>{opening.title}</h1>
        <p>{opening.summary}</p>
        <SideSwitch label="You play" side={you} onChange={(side) => { setYou(side); setFlip(false); }} />
        <div className="row">
          <FlipButton onFlip={() => setFlip((value) => !value)} />
          <button type="button" className="btn" onClick={() => setNonce((value) => value + 1)}>Restart</button>
        </div>
      </aside>
    </div>
  );
}

function Line({ opening, side, orientation, sound }: { opening: Opening; side: Side; orientation: Orientation; sound: boolean }) {
  const chess = useRef(new Chess());
  const [ply, setPly] = useState(0);
  const [version, setVersion] = useState(0);
  const [last, setLast] = useState<{ from: string; to: string } | null>(null);
  const [hint, setHint] = useState(0);
  const [note, setNote] = useState("Your move.");
  const [done, setDone] = useState(false);
  const userPly = (index: number) => (index % 2 === 0 ? "w" : "b") === side;

  useEffect(() => {
    if (done || ply >= opening.moves.length || userPly(ply)) return;
    const timer = window.setTimeout(() => {
      playBook(ply, true);
    }, 420);
    return () => window.clearTimeout(timer);
  }, [ply, done]);

  function playBook(index: number, coach: boolean) {
    const move = opening.moves[index];
    const played = playSan(chess.current, move.san);
    if (!played) return;
    setLast({ from: played.from, to: played.to });
    setHint(0);
    setPly(index + 1);
    setVersion((value) => value + 1);
    const comment = side === "w" ? move.white : move.black;
    setNote(comment);
    if (sound) playSound(played.captured ? "capture" : played.san.includes("#") ? "mate" : "move");
    if (index + 1 >= opening.moves.length) setDone(true);
    if (!coach) setNote(comment);
  }

  function onMove(from: string, to: string, promotion?: "q" | "r" | "b" | "n") {
    if (done || !userPly(ply)) return;
    const expected = opening.moves[ply];
    const probe = new Chess(chess.current.fen());
    const played = playUci(probe, from + to + (promotion ?? ""));
    if (!played) return;
    if (played.san !== expected.san) {
      setHint(2);
      setNote(`Not yet. ${expected.prompt}`);
      if (sound) playSound("wrong");
      return;
    }
    playBook(ply, false);
  }

  function playExpected() {
    if (done || !userPly(ply)) return;
    playBook(ply, false);
  }

  const book = !done && userPly(ply) ? sanToSquares(chess.current, opening.moves[ply].san) : null;
  const marks = book && hint > 0 ? (hint === 1 ? [book.from] : [book.from, book.to]) : [];
  const prompt = !done && ply < opening.moves.length ? opening.moves[ply].prompt : "The line is complete.";

  return (
    <div className="stack">
      <Board
        chess={chess.current}
        orientation={orientation}
        movable={!done && userPly(ply)}
        lastMove={last}
        hintSquares={marks}
        onMove={onMove}
      />
      <p>{note}</p>
      {!done && userPly(ply) ? <p className="muted">{prompt}</p> : null}
      <div className="row">
        <button type="button" className="btn" disabled={done || !userPly(ply)} onClick={() => setHint((value) => Math.min(2, value + 1))}>Hint</button>
        <button type="button" className="btn" disabled={done || !userPly(ply)} onClick={playExpected}>Play the move</button>
      </div>
      <div className="moves">
        {opening.moves.slice(0, ply).map((move, index) => (
          <span key={`${move.san}-${index}`}>{index % 2 === 0 ? `${index / 2 + 1}.` : ""} {move.san}</span>
        ))}
      </div>
      <span style={{ display: "none" }}>{version}</span>
    </div>
  );
}
