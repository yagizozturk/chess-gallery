import type { ReactNode, RefObject } from "react";

import { BOARD_FRAME, BOARD_RADIUS, GameLayout, useBonusBoardSize } from "@/features/bonus/games/parts";
import { BoardOverEffects, BoardUnderEffects } from "@/features/puzzle/board/effects/board-layers";
import { BoardStage } from "@/features/puzzle/board/effects/board-stage";
import type { BoardEvents } from "@/features/puzzle/board/effects/events";
import { useEffectHaptics } from "@/features/puzzle/board/effects/use-effect-haptics";
import { type BoardMark, type BoardMove, GalleryBoard, type GalleryBoardHandle } from "@/features/puzzle/board/gallery-board";
import type { MasterWatch } from "@/features/puzzle/mentor/master-cues";
import type { MentorStatus } from "@/features/puzzle/mentor/mentor";
import { useCoordinatesShown } from "@/features/settings/coordinates-setting";

type MoveGameLayoutProps = {
  boardRef: RefObject<GalleryBoardHandle | null>;
  /** The first position: later ones come through the board's own moves. */
  fen: string;
  side: "w" | "b";
  interactive: boolean;
  marks: BoardMark[];
  onMove: (move: BoardMove) => void;
  /** The board effects' stream; null when they are off. */
  events: BoardEvents | null;
  status: MentorStatus;
  watch: MasterWatch;
  /** Under the board. */
  children?: ReactNode;
};

/** A bonus game played by moving the pieces, with the board effects of the puzzle screen (specs/036-bonus-games). */
export function MoveGameLayout({ boardRef, fen, side, interactive, marks, onMove, events, status, watch, children }: MoveGameLayoutProps) {
  const size = useBonusBoardSize();
  const coordinates = useCoordinatesShown();
  const orientation = side === "w" ? "white" : "black";
  const layer = events ? { events, squareSize: size / 8, orientation: orientation as "white" | "black" } : null;
  useEffectHaptics(events);
  return (
    <GameLayout
      boardSize={size}
      status={status}
      watch={watch}
      events={events}
      stage={(framed) => (
        <BoardStage events={events} boardSize={size} orientation={orientation} frame={BOARD_FRAME}>
          {framed}
        </BoardStage>
      )}
      board={
        <GalleryBoard
          ref={boardRef}
          fen={fen}
          orientation={orientation}
          size={size}
          interactive={interactive}
          marks={marks}
          coordinates={coordinates}
          cornerRadius={BOARD_RADIUS}
          underlay={layer ? <BoardUnderEffects {...layer} /> : null}
          overlay={layer ? <BoardOverEffects {...layer} /> : null}
          onMove={onMove}
        />
      }
    >
      {children}
    </GameLayout>
  );
}
