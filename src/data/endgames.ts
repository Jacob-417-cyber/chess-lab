import type { Side } from "../lib/chess";

export type Goal =
  | { type: "mate"; moves: number }
  | { type: "promote"; moves: number }
  | { type: "capture-pawn"; moves: number }
  | { type: "hold"; moves: number }
  | { type: "study"; moves: number }
  | { type: "convert"; moves: number };

export type Endgame = {
  id: string;
  group: string;
  title: string;
  summary: string;
  lesson: string[];
  fen: Record<Side, string>;
  goal: Record<Side, Goal>;
  task: Record<Side, string>;
};

const same = (fen: string): Record<Side, string> => ({ w: fen, b: fen });

export const ENDGAMES: Endgame[] = [
  {
    id: "kq",
    group: "Basic mates",
    title: "King and queen",
    summary: "Drive the king to the edge, then mate with the queen protected by your king.",
    lesson: [
      "Use the queen to take a rank or a file away, one line at a time. Do not check until the box is small.",
      "Keep your king close enough to protect the queen. A queen next to the enemy king, left on her own, is captured.",
      "The mate is a queen check on the edge, with your king covering the square she stands on, or a queen on the next rank while your king holds the opposition.",
      "Stalemate is the usual mistake: when the king has one square left, make sure your check still leaves that square attacked.",
    ],
    fen: same("8/8/8/4k3/8/8/8/4KQ2 w - - 0 1"),
    goal: { w: { type: "mate", moves: 25 }, b: { type: "hold", moves: 20 } },
    task: {
      w: "Mate the lone king. Shrink the box before you check.",
      b: "You are the lone king. Stay in the center as long as you can and watch for stalemate.",
    },
  },
  {
    id: "kr",
    group: "Basic mates",
    title: "King and rook",
    summary: "Cut the king off with the rook, bring your king up, then push one rank at a time.",
    lesson: [
      "A rook mates only with the help of its king. First put the rook on a rank or file that the enemy king cannot cross.",
      "Bring your king opposite the enemy king, with one square between them. That is opposition.",
      "Check with the rook along the edge. Your king covers the flight squares beside the enemy king.",
      "If the kings are not in opposition, a check lets the king step toward you. Wait, or step your king up, instead of checking too soon.",
    ],
    fen: same("8/8/8/4k3/8/8/8/4K2R w - - 0 1"),
    goal: { w: { type: "mate", moves: 30 }, b: { type: "hold", moves: 20 } },
    task: {
      w: "Cut the king off, take the opposition, and mate with the rook.",
      b: "Stay off the edge. Step toward the rook when a check is not protected.",
    },
  },
  {
    id: "ladder",
    group: "Basic mates",
    title: "Two rooks",
    summary: "The ladder: the rooks take turns checking, one rank closer each time.",
    lesson: [
      "Keep the rooks on neighboring ranks, or neighboring files. One checks, the other waits on the next line.",
      "Do not put a rook where the king can take it. The checking rook must be protected by the other rook, or far enough away.",
      "Your king can stay out of the way. Two rooks do not need it, as long as they are not left loose.",
      "Drive the king to the edge. The last check is on the edge rank or file, with the second rook covering the rank behind.",
    ],
    fen: same("8/8/4k3/8/8/8/R7/R3K3 w - - 0 1"),
    goal: { w: { type: "mate", moves: 20 }, b: { type: "hold", moves: 16 } },
    task: {
      w: "Mate with the two rooks. Alternate checks and walk the king to the edge.",
      b: "Attack a rook whenever the checks leave one loose.",
    },
  },
  {
    id: "kbb",
    group: "Basic mates",
    title: "King and two bishops",
    summary: "The bishops take opposite colors. Drive the king into a corner of the same color as your king.",
    lesson: [
      "One bishop holds a diagonal; the other holds the neighboring diagonal. Together they make a wall.",
      "Your king walks beside that wall and pushes the enemy king backward.",
      "The mate is in the corner. The corner square must be the color your king can attack, with one bishop covering it.",
      "A bishop that wanders off its diagonal lets the king back into the center. Reset the wall before you chase.",
    ],
    fen: same("8/8/4k3/8/8/8/8/2B1KB2 w - - 0 1"),
    goal: { w: { type: "mate", moves: 30 }, b: { type: "hold", moves: 20 } },
    task: {
      w: "Mate with the two bishops. Keep them on neighboring diagonals and push toward a corner.",
      b: "Head for a corner the bishops do not control, and stay off the edge while you can.",
    },
  },
  {
    id: "opposition",
    group: "King and pawn",
    title: "The opposition",
    summary: "Whoever is not to move, with the kings one square apart, has the opposition.",
    lesson: [
      "Direct opposition: the kings face each other with one square between them, and it is the other side's turn. That side must give way.",
      "With a pawn on the fourth rank or lower, the key squares are two ranks in front of the pawn. For a pawn on e4, those squares are d6, e6 and f6.",
      "Once the pawn reaches the fifth rank or further, the key squares are the three squares immediately in front of it.",
      "Outflank: when the enemy king steps aside, you step to the other side and take the opposition again. Then the pawn advances with your king in front.",
    ],
    fen: {
      w: "8/4k3/8/4K3/4P3/8/8/8 b - - 0 1",
      b: "8/4k3/8/4K3/4P3/8/8/8 w - - 0 1",
    },
    goal: { w: { type: "promote", moves: 24 }, b: { type: "hold", moves: 16 } },
    task: {
      w: "Black is to move, so you have the opposition. Outflank and queen the pawn.",
      b: "White is to move, so you have the opposition. Stay in front of the pawn and hold the draw.",
    },
  },
  {
    id: "keys",
    group: "King and pawn",
    title: "Key squares",
    summary: "If your king reaches a key square, the pawn queens even against the best defense.",
    lesson: [
      "A pawn on the second, third or fourth rank has its key squares two ranks ahead. A pawn on e4 is won if your king reaches d6, e6 or f6.",
      "A pawn on the fifth rank or beyond has the three squares directly in front of it as key squares. A pawn on e5 is won from d6, e6 or f6 as well, which is now immediately in front.",
      "The king should lead the pawn. Pushing the pawn first often gives the opposition away.",
      "The defending king wants to stand on the promotion square, or directly in front of the pawn, and take the opposition when your king steps up.",
    ],
    fen: {
      w: "3k4/8/4K3/4P3/8/8/8/8 w - - 0 1",
      b: "8/8/8/4k3/4P3/4K3/8/8 w - - 0 1",
    },
    goal: { w: { type: "promote", moves: 24 }, b: { type: "hold", moves: 16 } },
    task: {
      w: "Your king is already on a key square. Queen the pawn.",
      b: "The pawn is not yet winning. Stand in front of it and do not step aside.",
    },
  },
  {
    id: "square",
    group: "King and pawn",
    title: "Rule of the square",
    summary: "A king inside the square of a passed pawn can catch it. A king outside cannot.",
    lesson: [
      "Draw a square from the pawn to its promotion square. If the defending king can step into that square, it catches the pawn.",
      "A pawn on the second rank is treated as if it stands on the third, because it can move two squares on its first move.",
      "Measure on the defender's turn. If it is the pawn's turn and the king is only on the corner of the square, the pawn may still escape.",
      "The attacking king is a bystander here. The race is between the pawn and the enemy king.",
    ],
    fen: {
      w: "7k/8/8/8/P7/8/8/4K3 w - - 0 1",
      b: "4k3/8/8/8/P7/8/8/4K3 b - - 0 1",
    },
    goal: { w: { type: "promote", moves: 12 }, b: { type: "capture-pawn", moves: 12 } },
    task: {
      w: "The black king is outside the square. Queen the pawn.",
      b: "Step into the square and catch the pawn before it queens.",
    },
  },
  {
    id: "break",
    group: "King and pawn",
    title: "The breakthrough",
    summary: "Three pawns against three on the same wing. A sacrifice opens a passer.",
    lesson: [
      "The move is g6. If Black takes with the f-pawn, h6 follows, and the f-pawn queens. If Black takes with the h-pawn, f6 does the same.",
      "Ignoring the offer also loses: gxh7 or gxf7 creates a passer at once.",
      "Count it before you sacrifice. The pawn that remains must not be stopped by the enemy king.",
      "The same shape works for Black, one rank lower, with the pawns pointing the other way.",
    ],
    fen: same("k7/5ppp/8/5PPP/8/8/8/K7 w - - 0 1"),
    goal: { w: { type: "promote", moves: 12 }, b: { type: "study", moves: 10 } },
    task: {
      w: "Break through and queen a pawn. Start with the right pawn sacrifice.",
      b: "Try to stop the breakthrough. Every capture loses. See which passer remains.",
    },
  },
  {
    id: "triangulation",
    group: "King and pawn",
    title: "Triangulation",
    summary: "Lose a move on purpose. A triangle with the king hands the opponent the turn.",
    lesson: [
      "When the pawn moves would weaken your position, move the king in a triangle: one step aside, one step back, one step home. You have used three moves, the opponent only two, and it is their turn in the same position.",
      "That is how you take the opposition when a direct step would give it away.",
      "The defender cannot copy the triangle if the edge of the board, or their own pawns, takes a square away.",
      "Look for the square where every king move loses, and arrange to move second from there.",
    ],
    fen: same("8/8/8/3k4/3p4/3K4/3P4/8 w - - 0 1"),
    goal: { w: { type: "study", moves: 12 }, b: { type: "hold", moves: 12 } },
    task: {
      w: "Practice the triangle. Try to hand Black the move without moving the pawn.",
      b: "Keep the opposition. If White triangulates, you will feel the turn land on you.",
    },
  },
  {
    id: "lucena",
    group: "Rook endgames",
    title: "Lucena",
    summary: "Pawn on the seventh, king in front of it, enemy king cut off. Build the bridge.",
    lesson: [
      "This is the winning rook ending. Your pawn is on the seventh, your king stands on the promotion square, and the enemy king is cut off by at least one file.",
      "The enemy rook checks from the side. You do not step in front of your own pawn yet.",
      "The bridge: put your rook on the same file as the enemy king, with check, and then swing it to the fourth rank. From there it blocks the checks.",
      "In the starting position the move is Rd1+. After the king steps aside, Rd4 builds the bridge. Then the pawn queens.",
    ],
    fen: same("1K1k4/1P6/8/8/8/8/8/r3R3 w - - 0 1"),
    goal: { w: { type: "convert", moves: 30 }, b: { type: "hold", moves: 16 } },
    task: {
      w: "Build the bridge and queen the pawn, or win the rook.",
      b: "Check from the side and keep the white king from stepping out. This position is lost, so make White show the bridge.",
    },
  },
  {
    id: "philidor",
    group: "Rook endgames",
    title: "Philidor",
    summary: "The drawing defense: rook on the sixth rank until the pawn steps up, then checks from behind.",
    lesson: [
      "Put the rook on the rank in front of the pawn, the sixth rank when you are defending against a white pawn. The enemy king cannot cross that rank.",
      "Keep your king on the promotion square, or next to it.",
      "When the pawn advances to the sixth rank, it no longer has a shield. Swing the rook to the file behind the pawn and check forever.",
      "Do not check while the pawn is still on the fifth or lower. The king steps up, the pawn hides, and the defense collapses.",
    ],
    fen: same("4k3/8/r7/4P3/4K3/8/8/4R3 b - - 0 1"),
    goal: { w: { type: "study", moves: 16 }, b: { type: "hold", moves: 16 } },
    task: {
      w: "Try to push the pawn through. A correct Philidor defense holds.",
      b: "Keep the rook on the sixth rank. When the pawn reaches the sixth, get behind it and check.",
    },
  },
  {
    id: "cutoff",
    group: "Rook endgames",
    title: "Cutting off the king",
    summary: "A rook on an open rank or file splits the board. The enemy king cannot cross.",
    lesson: [
      "Before you check, put the rook where it cuts the king off from the center. A rook on the e-file, with the enemy king on the d-file or the f-file, does that job.",
      "Checking too early lets the king step toward the rook and closer to your king.",
      "Once the king is cut off, bring your own king across and only then shorten the box.",
      "The same idea wins Lucena and mates with king and rook. The rook is a fence, not just a checker.",
    ],
    fen: same("4k3/8/8/8/4K3/8/8/R7 w - - 0 1"),
    goal: { w: { type: "mate", moves: 30 }, b: { type: "hold", moves: 18 } },
    task: {
      w: "Cut the king off with the rook, then mate.",
      b: "Step toward the open side and do not let the rook build a short box for free.",
    },
  },
  {
    id: "knight-bishop",
    group: "Minor pieces",
    title: "Knight against a bad bishop",
    summary: "Pawns fixed on the bishop's color make the bishop a tall pawn. The knight takes what the bishop cannot defend.",
    lesson: [
      "A bishop stuck on light squares cannot attack, or defend, a pawn on a dark square.",
      "Here the black pawns sit on dark squares and the bishop is on light squares. The knight can reach the pawns. The bishop never can.",
      "Do not trade the knight for the bishop unless it wins the game at once. The knight is the piece that can change colors.",
      "The defending plan is to keep the king near the pawns the knight is aiming at, and not to put more pawns on the color the bishop cannot help.",
    ],
    fen: same("2b4k/8/8/p1p1p3/8/8/3N4/6K1 w - - 0 1"),
    goal: { w: { type: "capture-pawn", moves: 8 }, b: { type: "hold", moves: 10 } },
    task: {
      w: "Win one of the dark-squared pawns. The bishop cannot defend them.",
      b: "Bring the king toward the pawns. The bishop cannot do it alone.",
    },
  },
  {
    id: "opposite",
    group: "Minor pieces",
    title: "Opposite-colored bishops",
    summary: "Each bishop lives on a color the other cannot touch. One extra pawn is often not enough.",
    lesson: [
      "Opposite-colored bishops means your bishop and the enemy bishop never attack the same square. You cannot challenge theirs.",
      "The defender puts the king on the color the enemy bishop attacks, and blocks the passer with the bishop.",
      "The attacker would rather have pawns on both wings, so the bishop cannot be in two places. One passed pawn, with the king in front of it, usually draws.",
      "Do not trade into a pure pawn ending unless you have counted the opposition. The bishop ending is the draw.",
    ],
    fen: same("2b5/8/4k3/4p3/4P3/4K3/8/2B5 w - - 0 1"),
    goal: { w: { type: "hold", moves: 12 }, b: { type: "hold", moves: 12 } },
    task: {
      w: "The bishops are on opposite colors. Hold the position. A single pawn will not queen.",
      b: "Block the light squares or the dark squares, whichever White's bishop attacks, and hold.",
    },
  },
  {
    id: "queen-pawn",
    group: "Minor pieces",
    title: "Queen against a pawn",
    summary: "A center pawn on the seventh loses if the queen can check the king off it. A rook pawn can draw.",
    lesson: [
      "Against a pawn on the b, d, e or g file, the queen checks until the enemy king has to step in front of the pawn. Then your king walks closer.",
      "Do not capture the pawn if it is protected and the capture is stalemate. Check first, or bring the king.",
      "A pawn on the a, c, f or h file is different. If the defending king reaches the corner in front of the pawn, the queen often has only stalemate.",
      "The next drill is that fortress. Here the pawn is a center pawn, and the queen wins.",
    ],
    fen: same("8/8/8/8/8/4k3/4p2K/4Q3 w - - 0 1"),
    goal: { w: { type: "capture-pawn", moves: 20 }, b: { type: "study", moves: 16 } },
    task: {
      w: "Win the pawn or mate. Keep checking the king away from the pawn.",
      b: "Push the pawn and stay near it. Against a center pawn the queen still wins if she keeps the checks.",
    },
  },
  {
    id: "queen-rp",
    group: "Minor pieces",
    title: "Queen against a rook pawn",
    summary: "Pawn on a2, king in the corner. The queen cannot take the pawn without stalemate.",
    lesson: [
      "The drawing corner is a1 or h1 for Black, a8 or h8 for White, with the pawn on the next square and the king beside it.",
      "The queen can take the pawn only when the king has another square. In the corner, taking the pawn is stalemate.",
      "Checks from a distance do not pull the king out if every check can be answered by stepping back to the corner.",
      "The c-pawn and the f-pawn draw the same way when the king is in the right corner. The b, d, e and g pawns do not.",
    ],
    fen: same("8/8/8/7Q/8/8/p7/k6K b - - 0 1"),
    goal: { w: { type: "study", moves: 14 }, b: { type: "hold", moves: 14 } },
    task: {
      w: "Try to win the pawn. If Black stays in the corner, the position is a draw.",
      b: "Keep the king on a1, a2 or b1 and b2. Do not step up the board.",
    },
  },
];

export function endgameById(id: string) {
  return ENDGAMES.find((item) => item.id === id);
}
