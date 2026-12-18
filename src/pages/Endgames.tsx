import { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { ENDGAMES, endgameById, type Endgame } from "../data/endgames";
import { Board, type Orientation } from "../components/Board";
import { FlipButton, SideSwitch } from "../components/SideSwitch";
import { other, playUci, type Side } from "../lib/chess";
import { chooseEngineMove } from "../lib/engineMove";
import { judge, snapshot, type Snapshot } from "../lib/goals";
import { playSound } from "../lib/sound";
import { useProgress } from "../state/Progress";

export function EndgameList() {
  const groups = [...new Set(ENDGAMES.map((item) => item.group))];
  return (
    <div className="stack">
      <div className="card stack">
        <span className="kicker">Endgames</span>
        <h1>Play the attack or the defense.</h1>
        <p>Each drill has a goal for White and a different goal for Black. Switching side restarts the position with you at the bottom.</p>
      </div>
      {groups.map((group) => (
        <section key={group} className="stack">
          <h2>{group}</h2>
          <div className="list">
            {ENDGAMES.filter((item) => item.group === group).map((item) => (
              <a key={item.id} className="item" href={`#/endgames/${item.id}`}>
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

export function EndgameDrill({ id }: { id: string }) {
  const endgame = endgameById(id);
  if (!endgame) {
    return (
      <div className="card stack">
        <h1>That endgame is not in the lab.</h1>
        <a href="#/endgames">Back to the list</a>
      </div>
    );
  }
  return <Drill endgame={endgame} />;
}

function Drill({ endgame }: { endgame: Endgame }) {
  const { progress, completeEndgame } = useProgress();
  const [you, setYou] = useState<Side>("w");
  const [flip, setFlip] = useState(false);
  const [nonce, setNonce] = useState(0);
  return (
    <div className="stage">
      <Session
        key={`${endgame.id}:${you}:${nonce}`}
        endgame={endgame}
        side={you}
        orientation={((flip ? other(you) : you) === "w" ? "white" : "black") as Orientation}
        sound={progress.sound}
        onComplete={() => completeEndgame(endgame.id, you)}
      />
      <aside className="panel">
        <a className="muted" href="#/endgames">All endgames</a>
        <h1>{endgame.title}</h1>
        <p>{endgame.summary}</p>
        <SideSwitch
          label="You play"
          side={you}
          onChange={(side) => {
            setYou(side);
            setFlip(false);
          }}
        />
        <div className="row">
          <FlipButton onFlip={() => setFlip((value) => !value)} />
          <button type="button" className="btn" onClick={() => setNonce((value) => value + 1)}>Reset</button>
        </div>
        <div className="callout">
          <strong>{you === "w" ? "White" : "Black"}'s goal. </strong>
          {endgame.task[you]}
        </div>
        <ol className="lesson">
          {endgame.lesson.map((line) => <li key={line}>{line}</li>)}
        </ol>
      </aside>
    </div>
  );
}

function Session({
  endgame,
  side,
  orientation,
  sound,
  onComplete,
}: {
  endgame: Endgame;
  side: Side;
  orientation: Orientation;
  sound: boolean;
  onComplete: () => void;
}) {
  const fen = endgame.fen[side];
  const goal = endgame.goal[side];
  const chess = useRef(new Chess(fen));
  const start = useRef<Snapshot>(snapshot(chess.current));
  const token = useRef(0);
  const done = useRef(false);
  const [version, setVersion] = useState(0);
  const [userMoves, setUserMoves] = useState(0);
  const [status, setStatus] = useState<"play" | "success" | "fail">("play");
  const [note, setNote] = useState(endgame.task[side]);
  const [thinking, setThinking] = useState(false);
  const [last, setLast] = useState<{ from: string; to: string } | null>(null);
  const [hintSquares, setHintSquares] = useState<string[]>([]);
  const moves = userMoves;

  useEffect(() => {
    if (status !== "play" || chess.current.turn() === side) return;
    const id = ++token.current;
    const current = chess.current.fen();
    setThinking(true);
    chooseEngineMove(current, { depth: 6, movetime: 880, skill: 20 }).then((result) => {
      if (id !== token.current || chess.current.fen() !== current) return;
      const played = result.uci ? playUci(chess.current, result.uci) : null;
      setThinking(false);
      if (!played) return;
      setLast({ from: played.from, to: played.to });
      if (sound) playSound(played.captured ? "capture" : "move");
      const verdict = judge(chess.current, side, goal, start.current, moves);
      if (verdict.state !== "play") finish(verdict.state, verdict.note);
      setVersion((value) => value + 1);
    });
  }, [version, status, side]);

  function finish(state: "success" | "fail", text: string) {
    setStatus(state);
    setNote(text);
    if (sound) playSound(state === "success" ? "mate" : "wrong");
    if (state === "success" && !done.current) {
      done.current = true;
      onComplete();
    }
  }

  function onMove(from: string, to: string, promotion?: "q" | "r" | "b" | "n") {
    if (status !== "play" || thinking || chess.current.turn() !== side) return;
    const played = playUci(chess.current, from + to + (promotion ?? ""));
    if (!played) return;
    const count = moves + 1;
    setUserMoves(count);
    setLast({ from: played.from, to: played.to });
    setHintSquares([]);
    if (sound) playSound(played.captured ? "capture" : chess.current.isCheckmate() ? "mate" : "move");
    const verdict = judge(chess.current, side, goal, start.current, count);
    if (verdict.state !== "play") finish(verdict.state, verdict.note);
    setVersion((value) => value + 1);
  }

  async function showMove() {
    if (chess.current.turn() !== side || status !== "play") return;
    const result = await chooseEngineMove(chess.current.fen(), { depth: 5, movetime: 500, skill: 20 });
    if (result.uci.length >= 4) setHintSquares([result.uci.slice(0, 2), result.uci.slice(2, 4)]);
  }

  const history = chess.current.history();

  return (
    <div className="stack">
      <Board chess={chess.current} orientation={orientation} movable={status === "play" && !thinking && chess.current.turn() === side} lastMove={last} hintSquares={hintSquares} onMove={onMove} />
      <p className={status === "success" ? "good" : status === "fail" ? "bad" : ""}>
        {thinking ? "Engine is thinking." : note}
      </p>
      <div className="row">
        <button type="button" className="btn" onClick={showMove} disabled={status !== "play" || thinking}>Show a strong move</button>
        <span className="muted">Move {moves} of {goal.moves}</span>
      </div>
      {history.length > 0 && <div className="moves">{history.map((san, index) => <span key={`${san}-${index}`}>{index % 2 === 0 ? `${Math.floor(index / 2) + 1}.` : ""} {san}</span>)}</div>}
    </div>
  );
}
