# Jacobo's Chess Lab

A chess training app for both colors: unlimited tactics, endgame drills, mate patterns, opening lines, and a game against the built-in engine.

The board uses light squares `#eeeeee`, slate-blue dark squares `#7086b8`, a thin `#3c4147` border, and gray coordinates outside the grid. Pieces are the Cburnett set. Move, capture, miss, and solved sounds are the Lichess Standard set.

## Train

- **Puzzles.** 124 checked tactics. Filter by theme, rating band, or side to move. Rated Mix adapts to your rating. Hints mark the piece, then the move. The board faces the solver, and you can turn it. After a puzzle, Analyze opens the current position on the analysis board.
- **Endgames.** Basic mates, king and pawn, rook endings, and minor-piece endings. Play the attack or the defense. The goal changes with the side.
- **Patterns.** Back-rank, smothered, Arabian, Anastasia, Boden, Opera, and Lolli, each from White and from Black.
- **Openings.** Principles, Scholar's mate and its refutation, the Fried Liver, Legal's mate, the Italian, the Sicilian, the Queen's Gambit Declined, the London, and the Caro-Kann. You play either color and the coach plays the other.
- **Play.** Beginner, club, or strong. Analysis mode imports and exports FEN and PGN. After a finished game, Review opens the final position so you can step through every move and try a different line. Hide the evaluation bar if you want a wider board; the choice stays in this browser. Focus mode fills the screen with the board until you exit or the game ends.

White / Black puts that side on the bottom and restarts the exercise. Flip only turns the view. Progress stays in this browser.

Dark mode is in the header. The choice stays in this browser, and the board keeps its light squares, slate-blue dark squares, and Cburnett pieces.

## Scripts

```bash
npm install
npm test
npm run dev
npm run build
```

`npm test` rechecks every puzzle, drill, pattern, and opening line with chess.js, and checks the engine against the starting position.

## Pieces

The piece SVGs in `public/pieces` are by Cburnett, from Wikimedia Commons, also distributed by Lichess. They are licensed CC BY-SA 3.0. See [ATTRIBUTION.md](ATTRIBUTION.md).
