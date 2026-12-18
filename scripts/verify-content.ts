import { readFileSync } from "node:fs";
import { Chess, type Square } from "chess.js";
import { Engine } from "../src/lib/engine";
import { material } from "../src/lib/chess";
import { PUZZLES, THEME_LABELS, sideOf, type Theme } from "../src/data/puzzles";
import { ENDGAMES } from "../src/data/endgames";
import { PATTERNS } from "../src/data/patterns";
import { OPENINGS } from "../src/data/openings";

const failures: string[] = [];

function fail(message: string) {
  failures.push(message);
}

function opponentInCheck(fen: string) {
  const parts = fen.split(" ");
  if (parts.length < 4) return true;
  parts[1] = parts[1] === "w" ? "b" : "w";
  parts[2] = "-";
  parts[3] = "-";
  try {
    return new Chess(parts.join(" ")).isCheck();
  } catch {
    return true;
  }
}

function loadFen(fen: string, label: string) {
  try {
    const chess = new Chess(fen);
    if (opponentInCheck(fen)) {
      fail(`${label} leaves the opponent in check: ${fen}`);
      return null;
    }
    const kings = { w: 0, b: 0 };
    for (const row of chess.board()) {
      for (const piece of row) if (piece?.type === "k") kings[piece.color] += 1;
    }
    if (kings.w !== 1 || kings.b !== 1) fail(`${label} does not have one king each`);
    return chess;
  } catch {
    fail(`${label} is not a legal FEN: ${fen}`);
    return null;
  }
}

function playLine(fen: string, moves: string[], label: string) {
  const chess = loadFen(fen, label);
  if (!chess) return null;
  if (chess.isCheckmate()) fail(`${label} is already checkmate`);
  for (const san of moves) {
    try {
      chess.move(san);
    } catch {
      fail(`${label} rejects ${san} from ${chess.fen()}`);
      return null;
    }
  }
  return chess;
}

const themes = Object.keys(THEME_LABELS) as Theme[];
const themeCount = Object.fromEntries(themes.map((theme) => [theme, 0])) as Record<Theme, number>;
let white = 0;
let black = 0;
let beginner = 0;
let intermediate = 0;
let advanced = 0;

for (const puzzle of PUZZLES) {
  const side = sideOf(puzzle.fen);
  if (side === "w") white += 1;
  else black += 1;
  if (puzzle.rating < 1200) beginner += 1;
  else if (puzzle.rating < 1600) intermediate += 1;
  else advanced += 1;
  for (const theme of puzzle.themes) themeCount[theme] += 1;
  const end = playLine(puzzle.fen, puzzle.moves, puzzle.id);
  if (!end) continue;
  const attackerMoves = Math.ceil(puzzle.moves.length / 2);
  if (puzzle.themes.includes("mate1") && attackerMoves !== 1) fail(`${puzzle.id} is not one attacker move`);
  if (puzzle.themes.includes("mate2") && attackerMoves !== 2) fail(`${puzzle.id} is not two attacker moves`);
  if (puzzle.themes.includes("mate3") && attackerMoves !== 3) fail(`${puzzle.id} is not three attacker moves`);
  const mating = puzzle.themes.some((theme) => theme === "mate1" || theme === "mate2" || theme === "mate3" || theme === "backrank");
  if (mating && !end.isCheckmate()) fail(`${puzzle.id} does not end in checkmate`);
  if (!end.isCheckmate()) {
    const after = material(end, side) - material(end, side === "w" ? "b" : "w");
    const start = loadFen(puzzle.fen, puzzle.id);
    if (start) {
      const before = material(start, side) - material(start, side === "w" ? "b" : "w");
      if (after < before + 1) fail(`${puzzle.id} does not gain material`);
    }
  }
}

if (PUZZLES.length < 100) fail(`only ${PUZZLES.length} puzzles`);
if (white < 40 || black < 40) fail(`color split ${white}/${black}`);
if (beginner < 20 || intermediate < 20 || advanced < 20) fail(`bands ${beginner}/${intermediate}/${advanced}`);
for (const theme of themes) if (themeCount[theme] < 8) fail(`${theme} has ${themeCount[theme]}`);

for (const endgame of ENDGAMES) {
  loadFen(endgame.fen.w, `${endgame.id} white`);
  loadFen(endgame.fen.b, `${endgame.id} black`);
  for (const side of ["w", "b"] as const) {
    if (!endgame.task[side] || !endgame.goal[side] || endgame.lesson.length < 3) fail(`${endgame.id} ${side} is missing a goal or lesson`);
  }
}

for (const pattern of PATTERNS) {
  if (pattern.drills.length < 2) fail(`${pattern.id} needs both colors`);
  const colors = new Set(pattern.drills.map((drill) => drill.fen.split(" ")[1]));
  if (!colors.has("w") || !colors.has("b")) fail(`${pattern.id} is missing a color`);
  for (const drill of pattern.drills) {
    const end = playLine(drill.fen, drill.moves, `${pattern.id} ${drill.fen}`);
    if (end && !end.isCheckmate()) fail(`${pattern.id} does not mate`);
  }
}

for (const opening of OPENINGS) {
  const chess = new Chess();
  for (const move of opening.moves) {
    try {
      chess.move(move.san);
    } catch {
      fail(`${opening.id} rejects ${move.san} from ${chess.fen()}`);
      break;
    }
    if (!move.prompt || !move.white || !move.black) fail(`${opening.id} ${move.san} is missing coaching`);
  }
}

const engine = new Engine();
const start = new Chess();
engine.load(start.fen());
const startPerft = engine.perft(3);
if (startPerft !== 8902) fail(`start perft ${startPerft}`);
const jsMoves = new Set(start.moves({ verbose: true }).map((move) => move.from + move.to + (move.promotion ?? "")));
engine.load(start.fen());
const engineMoves = new Set(engine.legalUci());
if (jsMoves.size !== engineMoves.size || [...jsMoves].some((move) => !engineMoves.has(move))) fail("legal move lists differ on the start position");

const mate = engine.search("6k1/5ppp/8/8/8/8/8/R6K w - - 0 1", { depth: 3, movetime: 400, skill: 20 });
if (mate.uci !== "a1a8" || mate.mate === null) fail(`back-rank search returned ${mate.uci} mate ${mate.mate}`);

const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const board = readFileSync(new URL("../src/components/Board.tsx", import.meta.url), "utf8");
if (!css.includes("#eeeeee") || !css.includes("#7086b8") || !css.includes("#3c4147")) fail("board colors are missing");
if (!board.includes("(fileIndex + rank) % 2 === 1")) fail("square color formula is missing");
for (const file of ["wK", "wQ", "wR", "wB", "wN", "wP", "bK", "bQ", "bR", "bB", "bN", "bP"]) {
  const svg = readFileSync(new URL(`../public/pieces/${file}.svg`, import.meta.url), "utf8");
  if (!svg.includes("<svg")) fail(`${file} is not an svg`);
}

const knight = new Chess("8/8/8/1N1k4/4q3/8/5PPP/6K1 w - - 0 1");
const fork = knight.moves({ square: "b5" as Square, verbose: true }).some((move) => move.san === "Nc3+");
if (!fork) fail("sample fork geometry changed");

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log(`ok puzzles=${PUZZLES.length} white=${white} black=${black} bands=${beginner}/${intermediate}/${advanced}`);
console.log(themes.map((theme) => `${theme}:${themeCount[theme]}`).join(" "));
console.log(`ok endgames=${ENDGAMES.length} patterns=${PATTERNS.length} openings=${OPENINGS.length} perft=${startPerft}`);
