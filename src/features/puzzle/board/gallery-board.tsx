import type { Square } from "chess.js";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { type GestureResponderEvent, View } from "react-native";
import Chessboard, { type ChessboardRef, type MoveResult } from "react-native-chessboard";

import { parseUci, type Uci } from "@/features/puzzle/engine/uci";
import { boardColors } from "@/theme";

// =================================================================================================
// The app's chess board, adapted from ChessVolt mobile's VoltBoard (react-native-chessboard: Skia +
// Reanimated + Gesture Handler, chess.js). The package boundary is here: another renderer would only
// change this file.
//   - Orientation follows the player's colour; last move and selected square are highlighted.
//   - Promotion: the package's own picker (no automatic queen).
//   - The board does not judge moves: the screen does, and takes a wrong move back with reset().
//   - playMove() animates a move for the other side (setup move, opponent's reply); it is not
//     reported through onMove.
// =================================================================================================

export type BoardMove = {
  from: Square;
  to: Square;
  promotion?: string;
  /** e2e4, e7e8q */
  uci: Uci;
  /** Position before the move. */
  fenBefore: string;
};

export type MarkTone = "hint" | "hintTarget" | "correct" | "wrong";
export type BoardMark = { square: Square; tone: MarkTone };

export type GalleryBoardHandle = {
  /** Back to a position, e.g. after a wrong move; `slideBack` animates that move in reverse. */
  reset: (fen: string, options?: { lastMove?: { from: Square; to: Square } | null; slideBack?: { from: Square; to: Square } }) => void;
  /** Animates a move of the side to move (not the player's). Resolves when the animation ends. */
  playMove: (uci: Uci) => Promise<boolean>;
};

type GalleryBoardProps = {
  /** First position. A new puzzle remounts the board (key). */
  fen: string;
  orientation: "white" | "black";
  size: number;
  interactive: boolean;
  marks?: BoardMark[];
  onMove?: (move: BoardMove) => void;
};

/** Mark priority: one colour per square, the first tone wins. */
const MARK_PRIORITY: (MarkTone | "selected")[] = ["wrong", "correct", "selected", "hint", "hintTarget"];
const MARK_COLORS: Record<MarkTone | "selected", string> = {
  selected: boardColors.selected,
  hint: boardColors.hint,
  hintTarget: boardColors.hintTarget,
  correct: boardColors.correct,
  wrong: boardColors.wrong,
};

const PACKAGE_COLORS = {
  white: boardColors.light,
  black: boardColors.dark,
  lastMoveHighlight: boardColors.lastMove,
  checkmateHighlight: boardColors.check,
  promotionPieceButton: boardColors.promotionButton,
};

const FILES = "abcdefgh";
const ALL_SQUARES: Square[] = Array.from({ length: 64 }, (_, i) => `${FILES[i % 8]}${Math.floor(i / 8) + 1}` as Square);

function squareAt(x: number, y: number, size: number, orientation: "white" | "black"): Square | null {
  const squareSize = size / 8;
  const column = Math.floor(x / squareSize);
  const row = Math.floor(y / squareSize);
  if (column < 0 || column > 7 || row < 0 || row > 7) return null;
  const file = orientation === "white" ? column : 7 - column;
  const rank = orientation === "white" ? 8 - row : row + 1;
  return `${FILES[file]}${rank}` as Square;
}

function turnOf(fen: string): "w" | "b" {
  return fen.split(" ")[1] === "b" ? "b" : "w";
}

export const GalleryBoard = forwardRef<GalleryBoardHandle, GalleryBoardProps>(
  ({ fen, orientation, size, interactive, marks = [], onMove }, ref) => {
    const boardRef = useRef<ChessboardRef>(null);
    const currentFenRef = useRef(fen);
    // Moves made through playMove() are the other side's: onMove ignores them.
    const autoMoveRef = useRef(false);
    const [selected, setSelected] = useState<Square | null>(null);

    const toneBySquare = useMemo(() => {
      const all: { square: Square; tone: MarkTone | "selected" }[] = selected
        ? [...marks, { square: selected, tone: "selected" }]
        : marks;
      const result = new Map<Square, MarkTone | "selected">();
      for (const tone of MARK_PRIORITY) {
        for (const mark of all) {
          if (mark.tone === tone && !result.has(mark.square)) result.set(mark.square, tone);
        }
      }
      return result;
    }, [marks, selected]);

    const applyMarks = useCallback(() => {
      const board = boardRef.current;
      if (!board) return;
      for (const square of ALL_SQUARES) {
        const tone = toneBySquare.get(square);
        board.highlight({ square, color: tone ? MARK_COLORS[tone] : "transparent" });
      }
    }, [toneBySquare]);

    useEffect(() => {
      applyMarks();
    }, [applyMarks]);

    useImperativeHandle(
      ref,
      () => ({
        reset(nextFen, options) {
          currentFenRef.current = nextFen;
          setSelected(null);
          const slide = options?.slideBack ? { from: options.slideBack.to, to: options.slideBack.from } : undefined;
          boardRef.current?.resetBoard(nextFen, { lastMove: options?.lastMove ?? null, ...(slide ? { slide } : {}) });
          applyMarks();
        },
        async playMove(uci) {
          const board = boardRef.current;
          if (!board) return false;
          const { from, to, promotion } = parseUci(uci);
          autoMoveRef.current = true;
          try {
            const move = await board.move({ from, to, ...(promotion ? { promotion } : {}) });
            if (move) currentFenRef.current = board.getState().fen;
            return !!move;
          } finally {
            autoMoveRef.current = false;
          }
        },
      }),
      [applyMarks],
    );

    function handleTouchStart(event: GestureResponderEvent) {
      if (!interactive) return;
      const square = squareAt(event.nativeEvent.locationX, event.nativeEvent.locationY, size, orientation);
      const piece = square ? pieceColorAt(currentFenRef.current, square) : null;
      setSelected(square && piece === turnOf(currentFenRef.current) ? square : null);
    }

    function handleMove({ move, state }: MoveResult) {
      const fenBefore = currentFenRef.current;
      currentFenRef.current = state.fen;
      if (autoMoveRef.current) return;
      setSelected(null);
      onMove?.({
        from: move.from,
        to: move.to,
        ...(move.promotion ? { promotion: move.promotion } : {}),
        uci: `${move.from}${move.to}${move.promotion ?? ""}`,
        fenBefore,
      });
    }

    return (
      <View style={{ width: size, height: size }} onTouchStart={handleTouchStart}>
        <Chessboard
          ref={boardRef}
          fen={fen}
          boardSize={size}
          flipped={orientation === "black"}
          gestureEnabled={interactive}
          withLetters={false}
          withNumbers={false}
          onMove={handleMove}
          colors={PACKAGE_COLORS}
        />
      </View>
    );
  },
);
GalleryBoard.displayName = "GalleryBoard";

/** Colour of the piece on a square, read from the FEN's board field. */
function pieceColorAt(fen: string, square: Square): "w" | "b" | null {
  const rows = fen.split(" ")[0]?.split("/") ?? [];
  const row = rows[8 - Number(square[1])];
  if (!row) return null;
  let file = 0;
  const target = FILES.indexOf(square[0]!);
  for (const char of row) {
    if (/\d/.test(char)) {
      file += Number(char);
    } else {
      if (file === target) return char === char.toUpperCase() ? "w" : "b";
      file += 1;
    }
    if (file > target) return null;
  }
  return null;
}
