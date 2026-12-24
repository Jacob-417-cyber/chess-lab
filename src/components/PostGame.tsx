import type { GameReview } from "../lib/review";

export function PostGame({
  review,
  onReview,
  onAnalyze,
  onNewGame,
}: {
  review: GameReview;
  onReview: () => void;
  onAnalyze: () => void;
  onNewGame: () => void;
}) {
  return (
    <section className="card post-game" aria-live="polite">
      <span className="kicker">{review.kicker}</span>
      <h2>{review.title}</h2>
      <p>{review.summary}</p>
      <ul className="post-game-facts">
        {review.facts.map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>
      {review.turningPoint && <p className="callout">{review.turningPoint}</p>}
      <div className="stack">
        <strong>Practical tips</strong>
        <ul className="lesson">
          {review.tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </div>
      <div className="row">
        <button type="button" className="btn primary" onClick={onReview}>
          Review
        </button>
        <button type="button" className="btn primary" onClick={onAnalyze}>
          Analyze
        </button>
        <button type="button" className="btn" onClick={onNewGame}>
          Start a new game
        </button>
      </div>
    </section>
  );
}
