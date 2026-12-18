export type PatternDrill = {
  fen: string;
  moves: string[];
  idea: string;
};

export type Pattern = {
  id: string;
  title: string;
  summary: string;
  lesson: string[];
  drills: PatternDrill[];
};

export const PATTERNS: Pattern[] = [
  {
    id: "back-rank",
    title: "Back-rank mate",
    summary: "A rook or queen on the last rank, with the king walled in by its own pawns.",
    lesson: [
      "The king on g8 with pawns on f7, g7 and h7 has no square on the seventh rank. A rook on the eighth rank then covers every flight.",
      "The same picture is white's king on the first rank, with pawns on f2, g2 and h2.",
      "A piece of your own on the back rank can be the thing that saves you, or the thing that blocks the last square. Look before you leave the rank empty.",
      "The defender's cure is luft: move one pawn, usually the h-pawn, so the king has a square.",
    ],
    drills: [
      {
        fen: "6k1/5ppp/8/8/8/8/8/R6K w - - 0 1",
        moves: ["Ra8#"],
        idea: "Ra8 is mate. The pawns on f7, g7 and h7 block the king, and the rook covers the whole eighth rank.",
      },
      {
        fen: "k6r/8/8/8/8/8/PPP5/1K6 b - - 0 1",
        moves: ["Rh1#"],
        idea: "Rh1 is the same mate with colors reversed. White's pawns on a2, b2 and c2 jail the king on a1.",
      },
    ],
  },
  {
    id: "smothered",
    title: "Smothered mate",
    summary: "A knight mates a king that is boxed in by its own pieces.",
    lesson: [
      "A knight does not need protection when the king cannot reach it. The king is a knight-move away, so it cannot capture.",
      "Philidor's pattern is the full version: the queen sacrifices on g8, the rook is forced to take, and that rook plugs the last square. Nf7 is mate.",
      "The queen must be protected by the knight, or the king simply takes it. The knight on h6 protects g8 and then jumps to f7.",
      "If the king has one empty square, it is not smothered. The queen sacrifice is what fills that square with the defender's own rook.",
    ],
    drills: [
      {
        fen: "6rk/6pp/8/4N3/8/8/8/6K1 w - - 0 1",
        moves: ["Nf7#"],
        idea: "Nf7 is mate. The king is surrounded by its own rook and pawns, and it cannot capture a knight sitting a knight-move away.",
      },
      {
        fen: "5r1k/6pp/7N/8/2Q5/8/8/6K1 w - - 0 1",
        moves: ["Qg8+", "Rxg8", "Nf7#"],
        idea: "Qg8+ forces the rook to capture, because the knight protects the queen. The rook now blocks g8, and Nf7 is smothered mate.",
      },
      {
        fen: "1k6/8/8/5q2/8/n7/PP6/K1R5 b - - 0 1",
        moves: ["Qb1+", "Rxb1", "Nc2#"],
        idea: "The same smothered mate for Black. Qb1+ drags the rook onto b1, and Nc2 is mate.",
      },
    ],
  },
  {
    id: "arabian",
    title: "Arabian mate",
    summary: "A rook and a knight in the corner. The knight protects the rook and covers the flight.",
    lesson: [
      "The rook lands on the square next to the king, on the edge, taking the pawn that stood there. The knight protects that rook.",
      "The knight also covers the one flight the rook does not. In the h8 corner, the knight on f6 covers g8 and protects a rook on h7.",
      "The king's own pawn on g7 takes the last square.",
      "A rook and knight mate like this only in the corner. In the center the king walks away.",
    ],
    drills: [
      {
        fen: "7k/6pp/5N2/8/8/8/6K1/7R w - - 0 1",
        moves: ["Rxh7#"],
        idea: "Rxh7 is mate. The knight on f6 protects the rook and covers g8. The pawn on g7 blocks the last flight.",
      },
      {
        fen: "r7/1k6/8/8/8/2n5/PP6/K7 b - - 0 1",
        moves: ["Rxa2#"],
        idea: "Rxa2 is the same mate in the other corner. The knight on c3 protects the rook and covers b1, and the pawn on b2 blocks the last flight.",
      },
    ],
  },
  {
    id: "anastasia",
    title: "Anastasia's mate",
    summary: "A knight and a rook. The knight covers the escape squares, the rook checks on the open file.",
    lesson: [
      "The knight on e7 covers g6 and g8. The pawn on g7 blocks g7. The king on h7 is short of air.",
      "The rook then checks on the h-file. Stepping to h8 does not help: that square stays on the rook's line once the king leaves h7.",
      "h6 is covered by the rook itself.",
      "The pattern needs the knight already in place. The rook only works because the knight has taken the side squares.",
    ],
    drills: [
      {
        fen: "8/4N1pk/8/8/8/8/K7/R7 w - - 0 1",
        moves: ["Rh1#"],
        idea: "Rh1 checks up the h-file. g6 and g8 are covered by the knight, g7 is the king's pawn, and h8 stays on the rook's line.",
      },
      {
        fen: "7r/7k/8/8/8/8/KP1n4/8 b - - 0 1",
        moves: ["Ra8#"],
        idea: "Ra8 checks down the a-file at the king on a2. The knight on d2 covers b1 and b3, the pawn on b2 blocks that square, and the rook covers a1 and a3.",
      },
    ],
  },
  {
    id: "boden",
    title: "Boden's mate",
    summary: "Two bishops on crossing diagonals, with the king boxed by its own pieces.",
    lesson: [
      "The bishops attack on opposite colors, so together they cover both colors around the king.",
      "One bishop is already cutting the escape squares. The other steps onto the checking diagonal.",
      "The king's own rook, bishop and pawn are what make it mate. Without those blockers the king would run.",
      "Boden's mate shows up when a king is stuck on c8 or c1, or the mirrored squares, with a friendly pawn on the neighboring file.",
    ],
    drills: [
      {
        fen: "1rkb4/2p5/2B5/3B4/8/8/8/4K3 w - - 0 1",
        moves: ["Be6#"],
        idea: "Be6 checks through d7. The bishop on c6 already covers a8, b7 and d7. The rook, the bishop and the pawn block the king.",
      },
      {
        fen: "3k4/8/8/8/4b3/5b2/5P2/4BKR1 b - - 0 1",
        moves: ["Bd3#"],
        idea: "Bd3 is Boden's mate for Black. The two bishops cross, and White's own pieces fill the flights.",
      },
    ],
  },
  {
    id: "opera",
    title: "Opera mate",
    summary: "Morphy's finish. A queen sacrifice drags a piece onto the square that blocks the king, and the rook mates.",
    lesson: [
      "The rook on the d-file wants d8. The knight on d7 can still get in the way, and the king has the back rank partly open.",
      "Qb8+ forces the knight to capture. The knight now sits on b8, which is the king's flight square.",
      "Rd8 is mate. The bishop on g5 protects the rook, so the king cannot take it.",
      "The pattern is a back-rank mate made by a deflection. The sacrificed queen is not the mating piece.",
    ],
    drills: [
      {
        fen: "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16",
        moves: ["Qb8+", "Nxb8", "Rd8#"],
        idea: "Qb8+ forces Nxb8. The knight blocks its own king, and Rd8 is mate, protected by the bishop on g5.",
      },
      {
        fen: "4rk2/ppp2ppp/6q1/3p4/1b1P4/3Q4/PPP1N2P/R1BK4 b - - 0 1",
        moves: ["Qg1+", "Nxg1", "Re1#"],
        idea: "The same Opera mate for Black. Qg1+ pulls the knight onto g1, and the rook mates on e1.",
      },
    ],
  },
  {
    id: "lolli",
    title: "Lolli's mate",
    summary: "A queen on g7, protected by a bishop on the long diagonal.",
    lesson: [
      "The queen steps next to the king, on g7. She must be protected, or the king takes her.",
      "The bishop on the long diagonal, here b2, protects g7 and also covers h8.",
      "The pawns on f7, g6 and h7 take the other flights. g6 is especially useful: it stops the king stepping sideways onto a light square the bishop might not cover.",
      "If h8 is empty and not covered, it is not Lolli's mate. Check that square before you play the queen.",
    ],
    drills: [
      {
        fen: "6k1/5p1p/6pQ/8/8/8/1B6/6K1 w - - 0 1",
        moves: ["Qg7#"],
        idea: "Qg7 is mate. The bishop on b2 protects the queen and covers h8. The pawns on f7, g6 and h7 block the king.",
      },
      {
        fen: "1k6/6b1/8/8/8/qP6/P1P5/1K6 b - - 0 1",
        moves: ["Qb2#"],
        idea: "Qb2 is Lolli's mate for Black. The bishop protects the queen beside the king.",
      },
    ],
  },
];

export function patternById(id: string) {
  return PATTERNS.find((item) => item.id === id);
}
