import type { PieceSymbol, Square } from "chess.js";

import type { RuleMistake } from "@/features/basics/lesson-rules";
import type { Uci } from "@/features/puzzle/engine/uci";

// =================================================================================================
// The 24 lessons of "Learn the Basics" (specs/038-learn-the-basics): all there is to them, by hand, in
// this one file. Nothing of them is in the database. White is the player and always to move; a position
// may have no king (lesson-rules.ts). Every text a lesson says is here too, English only, one short
// sentence in `bubble`. src/features/basics/__tests__/lessons.test.ts plays all of them: run `npm test`
// after any change.
// =================================================================================================

export const LESSON_PIECES = ["rook", "bishop", "queen", "knight", "pawn", "king"] as const;
export type LessonPiece = (typeof LESSON_PIECES)[number];

/** Why a move is taken back: it cannot be played, or ("goal") it can, but it is not what the lesson asks. */
export type Mistake = RuleMistake | "goal";

export type LessonGoal =
  /** Any move the rules allow. */
  | { type: "any" }
  /** The move to this square. */
  | { type: "reach"; square: Square }
  /** A move that takes a piece. */
  | { type: "capture" }
  /** A pawn on the last row. On the way every move the rules allow is right. */
  | { type: "promote" }
  /** Checkmate in this move. */
  | { type: "mate" }
  /** Land on every star, in any order. Every move the rules allow is right. */
  | { type: "stars"; squares: readonly Square[] }
  /** Take every black piece, in any order. Every move the rules allow is right. */
  | { type: "captures" }
  /** Out of check with any move, then black's one fixed move, then checkmate in one. */
  | { type: "escape-mate"; reply: Uci };

export type Lesson = {
  /** Also in the address, the saved progress and the analytics: never changes. */
  id: string;
  piece: LessonPiece;
  /** show: its squares light up, an arrow, any move. try…mate: one exercise. game: two or three moves. */
  kind: "show" | "try" | "capture" | "promote" | "escape" | "mate" | "game";
  /** FEN placement. */
  position: string;
  goal: LessonGoal;
  /** One right way to play it, white's moves only. */
  solution: readonly Uci[];
  /** The arrow shown from the start; null: only after the second mistake, from where the piece is then. */
  arrow: Uci | null;
  /** Squares that light up, in this order. */
  highlight: readonly Square[];
  /** Squares lit in red: the king may not go there. */
  danger?: readonly Square[];
  /** What the Master says: one short sentence. */
  bubble: string;
  /** In place of `bubble` once part of the goal is done: after the first part, the second… */
  then?: readonly string[];
  /** What he says about a wrong move here; what is not here comes from PIECE_MISTAKES. */
  wrong: Partial<Record<Mistake, string>>;
  /** The tile of the painting it opens, 0 at the top left. Each once; the painting's own title and signature (6, 0) last. */
  tile: number;
};

/** What he says about a move the piece cannot make, in every lesson. By the piece that was moved. */
export const PIECE_MISTAKES: Record<PieceSymbol, Partial<Record<Mistake, string>>> = {
  r: {
    diagonal: "Rooks can't move diagonally. Try a straight line.",
    shape: "Rooks only move in straight lines.",
    blocked: "A rook can't jump over pieces.",
  },
  b: {
    straight: "Bishops can't move straight. Try a diagonal.",
    shape: "Bishops only move diagonally.",
    blocked: "A bishop can't jump over pieces.",
  },
  q: {
    shape: "Queens can't jump like that. Try a straight line or a diagonal.",
    blocked: "Even the queen can't jump over pieces.",
  },
  n: { shape: "Knights move in an L: two squares, then one to the side." },
  p: {
    diagonal: "Pawns only move diagonally when they capture.",
    shape: "Pawns can't go there. They only move forward.",
    blocked: "Something is in the way, and pawns can't jump.",
  },
  k: { shape: "Too far! The king moves one square at a time." },
};

export const LESSONS: readonly Lesson[] = [
  // ---- Rook ------------------------------------------------------------------------------------
  {
    id: "rook-1",
    piece: "rook",
    kind: "show",
    position: "8/8/8/8/3R4/8/8/8",
    goal: { type: "any" },
    solution: ["d4d8"],
    arrow: "d4d8",
    highlight: ["d5", "e4", "d3", "c4", "d6", "f4", "d2", "b4", "d7", "g4", "d1", "a4", "d8", "h4"],
    bubble: "The rook moves in straight lines.",
    wrong: {},
    tile: 22,
  },
  {
    id: "rook-2",
    piece: "rook",
    kind: "try",
    position: "8/8/8/8/8/8/1R6/8",
    goal: { type: "reach", square: "g2" },
    solution: ["b2g2"],
    arrow: null,
    highlight: ["g2"],
    bubble: "Slide the rook to the glowing square.",
    wrong: { goal: "Good rook move! Now try the glowing square." },
    tile: 4,
  },
  {
    id: "rook-3",
    piece: "rook",
    kind: "capture",
    position: "8/2n5/8/8/8/2R5/8/8",
    goal: { type: "capture" },
    solution: ["c3c7"],
    arrow: null,
    highlight: ["c7"],
    bubble: "Capture a piece by landing on its square.",
    wrong: { goal: "That square is empty. Land on the black knight." },
    tile: 18,
  },
  {
    id: "rook-4",
    piece: "rook",
    kind: "game",
    position: "8/8/8/8/8/8/8/R7",
    goal: { type: "stars", squares: ["a6", "f6", "f2"] },
    solution: ["a1a6", "a6f6", "f6f2"],
    arrow: null,
    highlight: [],
    bubble: "Collect all three stars with your rook.",
    then: ["Two stars left!", "One star left!"],
    wrong: {},
    tile: 17,
  },
  // ---- Bishop ----------------------------------------------------------------------------------
  {
    id: "bishop-1",
    piece: "bishop",
    kind: "show",
    position: "8/8/8/8/3B4/8/8/8",
    goal: { type: "any" },
    solution: ["d4g7"],
    arrow: "d4g7",
    highlight: ["e5", "e3", "c3", "c5", "f6", "f2", "b2", "b6", "g7", "g1", "a1", "a7", "h8"],
    bubble: "The bishop moves diagonally.",
    wrong: {},
    tile: 12,
  },
  {
    id: "bishop-2",
    piece: "bishop",
    kind: "try",
    position: "8/8/8/8/8/8/8/2B5",
    goal: { type: "reach", square: "h6" },
    solution: ["c1h6"],
    arrow: null,
    highlight: ["h6"],
    bubble: "Slide the bishop to the glowing square.",
    wrong: { goal: "Good bishop move! Now try the glowing square." },
    tile: 5,
  },
  {
    id: "bishop-3",
    piece: "bishop",
    kind: "capture",
    position: "8/8/r7/8/8/8/8/5B2",
    goal: { type: "capture" },
    solution: ["f1a6"],
    arrow: null,
    highlight: ["a6"],
    bubble: "Now capture the rook with your bishop.",
    wrong: { goal: "That square is empty. Land on the black rook." },
    tile: 23,
  },
  {
    id: "bishop-4",
    piece: "bishop",
    kind: "game",
    position: "8/8/8/8/8/8/8/2B5",
    goal: { type: "stars", squares: ["f4", "c7", "a5"] },
    solution: ["c1f4", "f4c7", "c7a5"],
    arrow: null,
    highlight: [],
    bubble: "Paint a path to the stars: the bishop never leaves its colour.",
    then: ["Two stars left!", "One star left!"],
    wrong: { straight: "The bishop stays on its colour. Try a diagonal." },
    tile: 20,
  },
  // ---- Queen -----------------------------------------------------------------------------------
  {
    id: "queen-1",
    piece: "queen",
    kind: "show",
    position: "8/8/8/8/3Q4/8/8/8",
    goal: { type: "any" },
    solution: ["d4a7"],
    arrow: "d4a7",
    highlight: [
      ...(["d5", "e5", "e4", "e3", "d3", "c3", "c4", "c5"] as const),
      ...(["d6", "f6", "f4", "f2", "d2", "b2", "b4", "b6"] as const),
      ...(["d7", "g7", "g4", "g1", "d1", "a1", "a4", "a7"] as const),
      ...(["d8", "h8", "h4"] as const),
    ],
    bubble: "The queen moves like a rook and a bishop combined.",
    wrong: {},
    tile: 13,
  },
  {
    id: "queen-2",
    piece: "queen",
    kind: "try",
    position: "8/8/8/8/8/8/8/3Q4",
    goal: { type: "reach", square: "h5" },
    solution: ["d1h5"],
    arrow: null,
    highlight: ["h5"],
    bubble: "Send the queen to the glowing square.",
    wrong: { goal: "Good queen move! Now try the glowing square." },
    tile: 11,
  },
  {
    id: "queen-3",
    piece: "queen",
    kind: "capture",
    position: "6r1/8/8/8/8/1Q6/8/8",
    goal: { type: "capture" },
    solution: ["b3g8"],
    arrow: null,
    highlight: ["g8"],
    bubble: "Capture the rook from across the board.",
    wrong: { goal: "That square is empty. Land on the black rook." },
    tile: 1,
  },
  {
    id: "queen-4",
    piece: "queen",
    kind: "game",
    position: "8/8/1n3p2/8/8/8/1Q3n2/8",
    goal: { type: "captures" },
    solution: ["b2b6", "b6f6", "f6f2"],
    arrow: null,
    highlight: [],
    bubble: "Take all three pieces, one at a time.",
    then: ["Two pieces left!", "One piece left!"],
    wrong: {},
    tile: 21,
  },
  // ---- Knight ----------------------------------------------------------------------------------
  {
    id: "knight-1",
    piece: "knight",
    kind: "show",
    position: "8/8/8/8/3N4/8/8/8",
    goal: { type: "any" },
    solution: ["d4e6"],
    arrow: "d4e6",
    highlight: ["e6", "f5", "f3", "e2", "c2", "b3", "b5", "c6"],
    bubble: "The knight jumps in an L: two squares, then one to the side.",
    wrong: {},
    tile: 16,
  },
  {
    id: "knight-2",
    piece: "knight",
    kind: "try",
    position: "8/8/8/8/8/8/8/6N1",
    goal: { type: "reach", square: "f3" },
    solution: ["g1f3"],
    arrow: null,
    highlight: ["f3"],
    bubble: "Jump to the glowing square.",
    wrong: { goal: "Good knight jump! Now try the glowing square." },
    tile: 3,
  },
  {
    id: "knight-3",
    piece: "knight",
    kind: "capture",
    position: "8/8/8/3b4/8/2N5/8/8",
    goal: { type: "capture" },
    solution: ["c3d5"],
    arrow: null,
    highlight: ["d5"],
    bubble: "Capture the bishop with an L-shaped jump.",
    wrong: { goal: "That square is empty. Land on the black bishop." },
    tile: 19,
  },
  {
    id: "knight-4",
    piece: "knight",
    kind: "game",
    position: "8/8/5pp1/3pp3/1pp5/1N6/8/8",
    goal: { type: "stars", squares: ["c5", "e6", "g7"] },
    solution: ["b3c5", "c5e6", "e6g7"],
    arrow: null,
    highlight: [],
    bubble: "Only the knight can jump over pieces, so go get the stars!",
    then: ["Two stars left!", "One star left!"],
    wrong: {},
    tile: 7,
  },
  // ---- Pawn ------------------------------------------------------------------------------------
  {
    id: "pawn-1",
    piece: "pawn",
    kind: "show",
    position: "8/8/8/8/8/8/4P3/8",
    goal: { type: "any" },
    solution: ["e2e4"],
    arrow: "e2e4",
    highlight: ["e3", "e4"],
    bubble: "Pawns move one square forward, or two on their first move.",
    wrong: { shape: "Pawns can't go there. Move one or two squares forward." },
    tile: 14,
  },
  {
    id: "pawn-2",
    piece: "pawn",
    kind: "capture",
    position: "8/8/8/3pn3/3P4/8/8/8",
    goal: { type: "capture" },
    solution: ["d4e5"],
    arrow: null,
    highlight: ["e5"],
    bubble: "Pawns capture diagonally, one square ahead.",
    wrong: {
      blocked: "Pawns can't capture straight ahead. Capture diagonally.",
      shape: "Pawns can't go there. Capture the knight diagonally.",
    },
    tile: 10,
  },
  {
    id: "pawn-3",
    piece: "pawn",
    kind: "promote",
    position: "8/4P3/8/8/8/8/8/8",
    goal: { type: "promote" },
    solution: ["e7e8"],
    arrow: null,
    highlight: ["e8"],
    bubble: "A pawn that reaches the last row becomes a queen!",
    wrong: {},
    tile: 9,
  },
  {
    id: "pawn-4",
    piece: "pawn",
    kind: "game",
    position: "8/8/4pn2/4P3/8/8/8/8",
    goal: { type: "promote" },
    solution: ["e5f6", "f6f7", "f7f8"],
    arrow: null,
    highlight: ["f8"],
    bubble: "Capture the knight, then run to the last row!",
    then: ["Now run to the last row!", "One more step!"],
    wrong: { blocked: "Pawns can't capture straight ahead. Capture diagonally." },
    tile: 15,
  },
  // ---- King ------------------------------------------------------------------------------------
  {
    id: "king-1",
    piece: "king",
    kind: "show",
    position: "4r3/8/8/8/3K4/8/8/8",
    goal: { type: "any" },
    solution: ["d4c5"],
    arrow: "d4c5",
    highlight: ["d5", "d3", "c3", "c4", "c5"],
    danger: ["e5", "e4", "e3"],
    bubble: "The king moves one square, but never into danger.",
    wrong: { danger: "The rook attacks that square. Your king can't go there." },
    tile: 8,
  },
  {
    id: "king-2",
    piece: "king",
    kind: "escape",
    position: "4r3/8/8/8/8/8/8/4K3",
    goal: { type: "any" },
    solution: ["e1d1"],
    arrow: null,
    highlight: [],
    bubble: "Your king is in check, so move it to safety!",
    wrong: { check: "The rook still attacks that square. Step out of its line." },
    tile: 2,
  },
  {
    id: "king-3",
    piece: "king",
    kind: "mate",
    position: "6k1/5ppp/8/8/8/8/8/4R1K1",
    goal: { type: "mate" },
    solution: ["e1e8"],
    arrow: "e1e8",
    highlight: ["e8"],
    bubble: "Checkmate: attack the king so it can't escape!",
    wrong: { goal: "That's not checkmate. Follow the arrow to the last row." },
    tile: 6,
  },
  {
    id: "king-4",
    piece: "king",
    kind: "game",
    position: "6k1/1p3ppp/8/7r/8/8/8/R6K",
    goal: { type: "escape-mate", reply: "b7b6" },
    solution: ["h1g1", "a1a8"],
    arrow: null,
    highlight: [],
    bubble: "Escape the check first, then give checkmate!",
    then: ["You're safe! Now find the checkmate."],
    wrong: {
      check: "Your king is still in check. Move it to safety first.",
      danger: "The rook attacks that square. Keep your king safe.",
      goal: "Not checkmate yet. Look at the last row.",
    },
    tile: 0,
  },
];

export const LESSONS_PER_PIECE = LESSONS.length / LESSON_PIECES.length;

/** The lesson with this id and its place (0-based); null for an id that does not exist. */
export function findLesson(id: string | undefined): { lesson: Lesson; index: number } | null {
  const index = LESSONS.findIndex((lesson) => lesson.id === id);
  return index < 0 ? null : { lesson: LESSONS[index]!, index };
}
