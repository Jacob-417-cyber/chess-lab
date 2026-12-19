import { useEffect, useState } from "react";
import { PATTERNS, patternById } from "../data/patterns";
import { other, sideOfFen, type Side } from "../lib/chess";
import { openAnalysis } from "../lib/analyze";
import { TacticPlay } from "../components/TacticPlay";
import { FlipButton, SideSwitch } from "../components/SideSwitch";
import { useProgress } from "../state/Progress";

export function PatternList() {
  return (
    <div className="stack">
      <div className="card stack">
        <span className="kicker">Checkmate patterns</span>
        <h1>Seven mates, both colors.</h1>
        <p>Each pattern has a White-to-move picture and a Black-to-move picture. The board faces the solver. You can turn it whenever you want.</p>
      </div>
      <div className="list">
        {PATTERNS.map((pattern) => (
          <a key={pattern.id} className="item" href={`#/patterns/${pattern.id}`}>
            <strong>{pattern.title}</strong>
            <span className="muted">{pattern.summary}</span>
          </a>
        ))}
      </div>
    </div>
  );
}

export function PatternDrill({ id }: { id: string }) {
  const pattern = patternById(id);
  const { progress } = useProgress();
  const [index, setIndex] = useState(0);
  const [bottom, setBottom] = useState<Side>("w");
  const [flip, setFlip] = useState(false);
  const [positionFen, setPositionFen] = useState<string | null>(null);
  const drill = pattern?.drills[index];

  useEffect(() => {
    if (!drill) return;
    setBottom(sideOfFen(drill.fen));
    setFlip(false);
    setPositionFen(drill.fen);
  }, [drill?.fen]);

  if (!pattern || !drill) {
    return <div className="card stack"><h1>That pattern is not in the lab.</h1><a href="#/patterns">Back</a></div>;
  }

  const orientation = (flip ? other(bottom) : bottom) === "w" ? "white" : "black";

  function changeSide(side: Side) {
    setBottom(side);
    setFlip(false);
  }

  const drillSwitch = (
    <div className="row">
      {pattern.drills.map((item, drillIndex) => (
        <button key={item.fen} type="button" className="choice" aria-pressed={drillIndex === index} onClick={() => setIndex(drillIndex)}>
          {sideOfFen(item.fen) === "w" ? "White" : "Black"} to move
        </button>
      ))}
    </div>
  );

  return (
    <div className="stage puzzle-stage">
      <div className="play-pane">
        <div className="play-side">
          <a className="muted" href="#/patterns">All patterns</a>
          <strong className="play-side-title">{pattern.title}</strong>
          <p className="tag">Solving as {sideOfFen(drill.fen) === "w" ? "White" : "Black"}</p>
          <SideSwitch label="Bottom" side={bottom} onChange={changeSide} />
        </div>
        <TacticPlay
          key={drill.fen}
          fen={drill.fen}
          moves={drill.moves}
          acceptAnyMate={drill.moves.length === 1}
          orientation={orientation}
          sound={progress.sound}
          idea={drill.idea}
          onPosition={setPositionFen}
          toolbar={(
            <>
              <div className="row puzzle-toolbar">
                <FlipButton onFlip={() => setFlip((value) => !value)} />
                <button
                  type="button"
                  className="btn"
                  onClick={() => openAnalysis(positionFen ?? drill.fen, (flip ? other(bottom) : bottom))}
                >
                  Analyze
                </button>
              </div>
              <div className="puzzle-secondary">{drillSwitch}</div>
            </>
          )}
          onSolved={() => undefined}
          onWrong={() => undefined}
        />
      </div>
      <aside className="panel">
        <a className="muted panel-heading" href="#/patterns">All patterns</a>
        <h1 className="panel-heading">{pattern.title}</h1>
        <p>{pattern.summary}</p>
        <p className="tag panel-solver">Solving as {sideOfFen(drill.fen) === "w" ? "White" : "Black"}</p>
        <div className="panel-play-controls">
          <SideSwitch label="Bottom" side={bottom} onChange={changeSide} />
          <div className="row">
            <FlipButton onFlip={() => setFlip((value) => !value)} />
            {drillSwitch}
            <button
              type="button"
              className="btn"
              onClick={() => openAnalysis(positionFen ?? drill.fen, (flip ? other(bottom) : bottom))}
            >
              Analyze
            </button>
          </div>
        </div>
        <ol className="lesson">
          {pattern.lesson.map((line) => <li key={line}>{line}</li>)}
        </ol>
      </aside>
    </div>
  );
}
