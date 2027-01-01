import type { Color, Square } from "chess.js";
import { forwardRef, type ReactNode, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { type GestureResponderEvent, StyleSheet, View } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";

import { type BoardPiece, type BoardRules, CHESS_RULES, type PromotionPiece, trackPlaced } from "@/features/puzzle/board/board-rules";
import { BoardCoordinates, BoardSquares, LegalTargets, SquareTints, type SquareTint } from "@/features/puzzle/board/board-squares";
import { dropSquare, type Orientation, squareAt, squareToCell } from "@/features/puzzle/board/geometry";
import { PieceView } from "@/features/puzzle/board/piece-view";
import { PromotionPicker } from "@/features/puzzle/board/promotion-picker";
import { SLIDE_MS } from "@/features/puzzle/board/slide";
import { type BoardRelease, useBoardGestures } from "@/features/puzzle/board/use-board-gestures";
import { parseUci, toUci, type Uci } from "@/features/puzzle/engine/uci";
import { boardColors } from "@/theme";

// =================================================================================================
// The app's chess board: a grid of Views, SVG pieces, chess.js for the rules (board-rules.ts).
//   - Tap a piece then a square, or drag it. Touch positions come from use-board-gestures.ts; what
//     they mean is decided here, on the JS thread.
//   - A piece let go off the board, or on a square it cannot go to, returns to its square.
//   - Promotion: our own picker (no automatic queen). Closing it takes the move back.
//   - The board does not judge moves: the screen does, and takes a wrong move back with reset().
//   - playMove() animates a move for the other side (setup move, opponent's reply); it is not
//     reported through onMove.
//   - The board knows nothing of effects: it only leaves room for them, a layer under the pieces and
//     one over them (specs/019-board-effects).
//   - The rules are chess.js's unless the caller brings its own (the lessons: specs/038-learn-the-basics).
// =================================================================================================

export type BoardMove = {
  from: Square;
  to: Square;
  promotion?: string;
  /** e2e4, e7e8q */
  uci: Uci;
  /** Position before the move. */
  fenBefore: string;
  /** When the piece reaches its square: 0 when it was dropped there, the slide when it was tapped there. */
  slideMs: number;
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
  orientation: Orientation;
  size: number;
  interactive: boolean;
  marks?: BoardMark[];
  /** Square names on the edge (a–h, 1–8). */
  coordinates?: boolean;
  /** Rounds the squares' corners; the pieces are not clipped, so a dragged one can leave the board. */
  cornerRadius?: number;
  /** Drawn over the squares and their colours, under the pieces; clipped to the board. Never touched. */
  underlay?: ReactNode;
  /** Drawn over the pieces, not clipped. Never touched. */
  overlay?: ReactNode;
  /** The rules it plays by; fixed for the board's life. */
  rules?: BoardRules;
  /** Knights leap in an arc instead of sliding. */
  knightsLeap?: boolean;
  onMove?: (move: BoardMove) => void;
};

/** What the board shows. */
type BoardView = {
  fen: string;
  /** The pieces of `fen`, except while a promotion waits for its piece: the pawn is already on its square. */
  pieces: BoardPiece[];
  lastMove: { from: Square; to: Square } | null;
  /** Pieces slide to their new squares (a dragged piece is already there). */
  slide: boolean;
  promotion: { from: Square; to: Square; color: Color } | null;
};

/** Mark priority: one colour per square, the first tone wins. */
const MARK_PRIORITY: (MarkTone | "selected")[] = ["wrong", "correct", "selected", "hint", "hintTarget"];
const NO_MARKS: BoardMark[] = [];

export const GalleryBoard = forwardRef<GalleryBoardHandle, GalleryBoardProps>(
  (
    { fen, orientation, size, interactive, marks = NO_MARKS, coordinates = false, cornerRadius = 0, underlay, overlay, rules = CHESS_RULES, knightsLeap = false, onMove },
    ref,
  ) => {
    const squareSize = size / 8;
    const [view, setView] = useState<BoardView>(() => ({
      fen,
      pieces: trackPlaced(rules.pieces(fen), []),
      lastMove: null,
      slide: false,
      promotion: null,
    }));
    /** The same view for the handlers, which can run twice before a render. */
    const viewRef = useRef(view);
    const [selected, setSelected] = useState<Square | null>(null);
    /** The touch under way: the own piece it started on, and whether that piece was selected before. */
    const touchRef = useRef<{ square: Square; wasSelected: boolean } | null>(null);
    const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

    const show = useCallback((next: BoardView) => {
      viewRef.current = next;
      setView(next);
    }, []);

    useEffect(() => {
      const pending = timers.current;
      return () => pending.forEach(clearTimeout);
    }, []);

    // ---- Moves ---------------------------------------------------------------------------------

    /** Plays a legal move on the board and shows it. Returns false when it is not legal. */
    const play = useCallback(
      (uci: Uci, slide: boolean): boolean => {
        const current = viewRef.current;
        const played = rules.applyMove(current.fen, uci);
        if (!played) return false;
        const { from, to } = played.move;
        // After the promotion picker the pawn is on `to` already.
        const shownFrom = current.promotion ? to : from;
        show({
          fen: played.fen,
          pieces: trackPlaced(rules.pieces(played.fen), current.pieces, { from: shownFrom, to }),
          lastMove: { from, to },
          slide,
          promotion: null,
        });
        setSelected(null);
        return true;
      },
      [rules, show],
    );

    const playAsPlayer = (uci: Uci, slide: boolean) => {
      const fenBefore = viewRef.current.fen;
      if (!play(uci, slide)) return;
      const { from, to, promotion } = parseUci(uci);
      onMove?.({ from, to, ...(promotion ? { promotion } : {}), uci, fenBefore, slideMs: slide ? SLIDE_MS : 0 });
    };

    /** The player wants to move a piece. Returns false when it cannot go there. */
    const attempt = (from: Square, to: Square, slide: boolean): boolean => {
      const current = viewRef.current;
      const decision = rules.decideMove(current.fen, from, to);
      if (decision.kind === "illegal") return false;
      if (decision.kind === "move") {
        playAsPlayer(decision.uci, slide);
        return true;
      }
      setSelected(null);
      show({
        ...current,
        pieces: current.pieces
          .filter((piece) => piece.square !== to)
          .map((piece) => (piece.square === from ? { ...piece, square: to } : piece)),
        slide,
        promotion: { from, to, color: decision.color },
      });
      return true;
    };

    const pickPromotion = (promotion: PromotionPiece) => {
      const pending = viewRef.current.promotion;
      if (pending) playAsPlayer(toUci({ from: pending.from, to: pending.to, promotion }), false);
    };

    const cancelPromotion = () => {
      const current = viewRef.current;
      if (!current.promotion) return;
      const { from, to } = current.promotion;
      show({ ...current, pieces: trackPlaced(rules.pieces(current.fen), current.pieces, { from: to, to: from }), slide: true, promotion: null });
    };

    useImperativeHandle(
      ref,
      () => ({
        reset(nextFen, options) {
          const back = options?.slideBack;
          setSelected(null);
          show({
            fen: nextFen,
            pieces: trackPlaced(rules.pieces(nextFen), viewRef.current.pieces, back ? { from: back.to, to: back.from } : undefined),
            lastMove: options?.lastMove ?? null,
            slide: !!back,
            promotion: null,
          });
        },
        playMove(uci) {
          if (!play(uci, true)) return Promise.resolve(false);
          // A timer, not the animation's callback: worklets never call back into the game. If the
          // board unmounts first the promise stays pending, so the caller does not go on.
          return new Promise((resolve) => {
            const timer = setTimeout(() => {
              timers.current.delete(timer);
              resolve(true);
            }, SLIDE_MS);
            timers.current.add(timer);
          });
        },
      }),
      [play, rules, show],
    );

    // ---- Touch ---------------------------------------------------------------------------------

    const handleTouchStart = (event: GestureResponderEvent) => {
      const { locationX, locationY, touches } = event.nativeEvent;
      if (!interactive || touches.length > 1) return;
      const square = squareAt(locationX, locationY, size, orientation);
      if (!rules.isOwnPiece(viewRef.current.fen, square)) {
        touchRef.current = null;
        return;
      }
      touchRef.current = { square, wasSelected: selected === square };
      setSelected(square);
    };

    const handleTap = (square: Square) => {
      const touch = touchRef.current;
      touchRef.current = null;
      if (rules.isOwnPiece(viewRef.current.fen, square)) {
        // A second tap on the selected piece lets it go.
        setSelected(touch?.square === square && touch.wasSelected ? null : square);
      } else if (selected && !attempt(selected, square, true)) {
        setSelected(null);
      }
    };

    const handleRelease = (release: BoardRelease) => {
      const ready = interactive && !viewRef.current.promotion;
      if (release.kind === "tap") {
        if (ready) handleTap(squareAt(release.x, release.y, size, orientation));
        return;
      }
      touchRef.current = null;
      const from = squareAt(release.startX, release.startY, size, orientation);
      const to = release.canceled ? null : dropSquare(release.x, release.y, size, orientation);
      const moved = ready && to !== null && attempt(from, to, false);
      if (!moved) sendHome(squareToCell(from, orientation));
    };

    // The gestures keep one onRelease for the board's lifetime and it runs the latest handler: they
    // are not registered again on every render, in particular not during a drag.
    const releaseRef = useRef<(release: BoardRelease) => void>(() => undefined);
    useLayoutEffect(() => {
      releaseRef.current = handleRelease;
    });
    const onRelease = useCallback((release: BoardRelease) => releaseRef.current(release), []);
    const { gesture, drag, sendHome, endDrag } = useBoardGestures({ boardSize: size, enabled: interactive, onRelease });

    // The dragged piece has a new square: from here on its own position counts. Runs after the piece
    // views' layout effects, so the piece never shows on its old square.
    useLayoutEffect(() => endDrag(), [endDrag, view]);

    // ---- Drawing -------------------------------------------------------------------------------

    const active = interactive ? selected : null;
    const targets = useMemo(() => (active ? rules.legalTargets(view.fen, active) : []), [active, rules, view.fen]);
    const mated = useMemo(() => rules.matedKing(view.fen), [rules, view.fen]);
    const turn = view.fen.split(" ")[1] === "b" ? "b" : "w";

    const tints = useMemo(() => {
      const result: SquareTint[] = [];
      const last = view.promotion ?? view.lastMove;
      if (last) {
        result.push({ key: "last-from", square: last.from, color: boardColors.lastMove });
        result.push({ key: "last-to", square: last.to, color: boardColors.lastMove });
      }
      if (mated) result.push({ key: "mate", square: mated, color: boardColors.check });
      const all: { square: Square; tone: MarkTone | "selected" }[] = active ? [...marks, { square: active, tone: "selected" }] : marks;
      const taken = new Set<Square>();
      for (const tone of MARK_PRIORITY) {
        for (const mark of all) {
          if (mark.tone !== tone || taken.has(mark.square)) continue;
          taken.add(mark.square);
          result.push({ key: `mark-${mark.square}`, square: mark.square, color: boardColors[tone] });
        }
      }
      return result;
    }, [active, marks, mated, view.lastMove, view.promotion]);

    return (
      <>
        <GestureDetector gesture={gesture}>
          <View testID="chess-board" style={{ width: size, height: size }} onTouchStart={handleTouchStart}>
            <View style={[StyleSheet.absoluteFill, { borderRadius: cornerRadius, overflow: "hidden" }]} pointerEvents="none">
              <BoardSquares />
              <SquareTints tints={tints} squareSize={squareSize} orientation={orientation} />
              {underlay}
              {coordinates ? <BoardCoordinates squareSize={squareSize} orientation={orientation} /> : null}
              <LegalTargets targets={targets} squareSize={squareSize} orientation={orientation} />
            </View>
            <View style={{ width: size, height: size }} pointerEvents="none">
              {view.pieces.map((piece) => (
                <PieceView
                  key={piece.id}
                  square={piece.square}
                  type={piece.type}
                  color={piece.color}
                  {...squareToCell(piece.square, orientation)}
                  squareSize={squareSize}
                  slide={view.slide}
                  leap={knightsLeap && piece.type === "n"}
                  draggable={piece.color === turn && !view.promotion}
                  drag={drag}
                />
              ))}
            </View>
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              {overlay}
            </View>
          </View>
        </GestureDetector>
        <PromotionPicker color={view.promotion?.color ?? null} onPick={pickPromotion} onCancel={cancelPromotion} />
      </>
    );
  },
);
GalleryBoard.displayName = "GalleryBoard";
