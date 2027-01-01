import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import type { JourneySection } from "@/api/types";
import { AppText } from "@/components/app-text";
import { FramedMosaic, mosaicSize } from "@/features/basics/framed-mosaic";
import { LESSON_BOARD_RULES } from "@/features/basics/lesson-board";
import { lessonFen, playerCheck, startLesson } from "@/features/basics/lesson-game";
import { AttackedSquare, GlowingTarget, KnightTrace, LessonArrowMark, LitSquares, litUntilMs, PaintTrail, PromotionLight, Stars } from "@/features/basics/lesson-marks";
import { type Lesson, LESSONS_PER_PIECE } from "@/features/basics/lessons";
import { PIECE_ICONS } from "@/features/basics/piece-icon";
import { type LessonPlayer, type LessonResult, PROMOTE_MS, useLessonPlayer } from "@/features/basics/use-lesson-player";
import { BOARD_FRAME, BOARD_RADIUS, GameLayout, useBonusBoardSize } from "@/features/bonus/games/parts";
import { BoardStage } from "@/features/puzzle/board/effects/board-stage";
import { CaptureBurst } from "@/features/puzzle/board/effects/parts/capture-burst";
import { CheckBeams, CheckPulse } from "@/features/puzzle/board/effects/parts/check-effects";
import { LandGlow, LightColumn, MoveTrail } from "@/features/puzzle/board/effects/parts/move-effects";
import { useEffectHaptics } from "@/features/puzzle/board/effects/use-effect-haptics";
import { GalleryBoard, type GalleryBoardHandle } from "@/features/puzzle/board/gallery-board";
import { useBoardEffects } from "@/features/settings/board-effects-setting";
import { useCoordinatesShown } from "@/features/settings/coordinates-setting";
import { basicsColors, colors, playFonts, puzzleColors, spacing } from "@/theme";

// A lesson on the board (specs/038-learn-the-basics), laid out as the puzzle screen: the Master says what to do,
// the lesson's marks are drawn under and over the pieces, the painting so far stands under the board in the
// hint's place. Another lesson is another LessonPlay (its key): nothing of the last one stays.

const MAX_PAINTING_HEIGHT = 128;
const PAINTING_FRAME = 4;
// The row under the board has a fixed height, so its text may only grow so much.
const MAX_FONT_SCALE = 1.3;
/** The arrow the lesson starts with waits for its squares; one that comes to help is there at once. */
const ARROW_FROM_MS = 300;
/** The screen slides in. */
const ENTER_MS = 400;

type LessonPlayProps = {
  lesson: Lesson;
  /** Its place in the whole section, 0-based. */
  index: number;
  /** The painting so far. */
  section: JourneySection;
  /** The screen slides in with this lesson: its squares and its arrow start once the board stands still. */
  enters: boolean;
  onDone: (result: LessonResult) => void;
};

export function LessonPlay({ lesson, index, section, enters, onDone }: LessonPlayProps) {
  const { t } = useTranslation();
  const effects = useBoardEffects();
  const coordinates = useCoordinatesShown();
  const boardRef = useRef<GalleryBoardHandle>(null);
  const player = useLessonPlayer(lesson, { boardRef, effects, onDone });
  // As it was when the lesson began: its own tile opens on the large one (tile-opening.tsx).
  const [before] = useState(section);
  const [there, setThere] = useState(!enters || !effects);
  useEffect(() => {
    if (there) return;
    const timer = setTimeout(() => setThere(true), ENTER_MS);
    return () => clearTimeout(timer);
  }, [there]);
  const events = effects ? player.events : null;
  useEffectHaptics(events);
  const size = useBonusBoardSize();
  const parts: PartsProps = { lesson, player, squareSize: size / 8, animated: effects };
  const fen = useMemo(() => lessonFen(startLesson(lesson)), [lesson]);

  const piece = t(`basics.pieces.${lesson.piece}`);
  const n = (index % LESSONS_PER_PIECE) + 1;
  const Icon = PIECE_ICONS[lesson.piece];
  return (
    <GameLayout
      boardSize={size}
      status={player.said}
      watch={player.watch}
      events={events}
      stage={(framed) => (
        <BoardStage events={events} boardSize={size} orientation="white" frame={BOARD_FRAME}>
          {framed}
        </BoardStage>
      )}
      board={
        <GalleryBoard
          ref={boardRef}
          fen={fen}
          orientation="white"
          size={size}
          interactive={player.interactive}
          marks={player.marks}
          coordinates={coordinates}
          cornerRadius={BOARD_RADIUS}
          rules={LESSON_BOARD_RULES}
          knightsLeap={lesson.piece === "knight"}
          underlay={there ? <UnderPieces {...parts} /> : null}
          overlay={there ? <OverPieces {...parts} /> : null}
          onMove={player.onMove}
        />
      }
    >
      <View style={styles.row} accessible accessibilityLabel={t("basics.placeA11y", { piece, n, total: LESSONS_PER_PIECE })}>
        <Icon size={24} strokeWidth={2.5} color={basicsColors.section.accent} />
        <AppText style={styles.piece} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {piece}
        </AppText>
        <View style={styles.place}>
          <AppText style={styles.placeText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {t("basics.place", { n, total: LESSONS_PER_PIECE })}
          </AppText>
        </View>
      </View>
      <PaintingSoFar section={before} />
    </GameLayout>
  );
}

type PartsProps = { lesson: Lesson; player: LessonPlayer; squareSize: number; animated: boolean };

/** Never touched, and hidden from screen readers: the bubble says what to do. */
function Layer({ children }: { children: ReactNode }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {children}
    </View>
  );
}

function UnderPieces({ lesson, player, squareSize, animated }: PartsProps) {
  const part = { squareSize, animated };
  const effect = { events: player.events, squareSize, orientation: "white" } as const;
  // A game's square to reach stays lit to its end; the rest goes with the first right move.
  const lit = player.phase !== "done" && (lesson.kind === "game" || player.moves.length === 0);
  const attacked = playerCheck(player.state);
  const jump = lesson.piece === "knight" ? player.moves[player.moves.length - 1] : undefined;
  return (
    <Layer>
      {lit && lesson.kind === "show" ? <LitSquares squares={lesson.highlight} danger={lesson.danger} {...part} /> : null}
      {lit && lesson.kind !== "show" ? lesson.highlight.map((square) => <GlowingTarget key={square} square={square} {...part} />) : null}
      {attacked ? <AttackedSquare square={attacked.king} {...part} /> : null}
      {lesson.kind === "game" && lesson.piece === "bishop" ? <PaintTrail moves={player.moves} {...part} /> : null}
      {jump ? <KnightTrace key={player.moves.length} {...jump} {...part} /> : null}
      {animated ? (
        <>
          <LandGlow {...effect} />
          <CheckPulse {...effect} />
          {/* A knight does not slide: its L says where it went. */}
          {lesson.piece === "knight" ? null : <MoveTrail {...effect} />}
        </>
      ) : null}
    </Layer>
  );
}

function OverPieces({ lesson, player, squareSize, animated }: PartsProps) {
  const part = { squareSize, animated };
  const effect = { events: player.events, squareSize, orientation: "white" } as const;
  const { arrow } = player;
  return (
    <Layer>
      {lesson.goal.type === "stars" ? <Stars squares={lesson.goal.squares} left={player.state.stars} {...part} /> : null}
      {arrow ? (
        <LessonArrowMark
          key={arrow.id}
          uci={arrow.uci}
          knight={lesson.piece === "knight"}
          delay={arrow.id > 0 ? 0 : lesson.kind === "show" ? litUntilMs(lesson.highlight.length + (lesson.danger?.length ?? 0)) : ARROW_FROM_MS}
          {...part}
        />
      ) : null}
      {animated ? (
        <>
          <LightColumn {...effect} />
          <CaptureBurst {...effect} />
          <CheckBeams {...effect} />
          {player.promotion ? <PromotionLight square={player.promotion} coverMs={PROMOTE_MS} squareSize={squareSize} /> : null}
        </>
      ) : null}
    </Layer>
  );
}

/** The painting as it is, small, in what the board leaves. */
function PaintingSoFar({ section }: { section: JourneySection }) {
  const { t } = useTranslation();
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const { width, height } = mosaicSize(section, room.width, Math.min(room.height, MAX_PAINTING_HEIGHT), PAINTING_FRAME);
  return (
    <View
      style={styles.painting}
      onLayout={({ nativeEvent: { layout } }) => setRoom({ width: Math.round(layout.width), height: Math.round(layout.height) })}
    >
      {height > 0 ? (
        <FramedMosaic section={section} width={width} height={height} frame={PAINTING_FRAME} accessibilityLabel={t("map.tilesOpen", { open: section.tiles_open, total: section.total_tiles })} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 36, flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.xs },
  piece: { flex: 1, fontFamily: playFonts.bodyBold, fontSize: 18, lineHeight: 24, color: colors.text },
  // As the puzzle's "Moves" pill.
  place: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: puzzleColors.button,
    borderBottomWidth: 3,
    borderBottomColor: puzzleColors.buttonEdge,
  },
  placeText: { fontFamily: playFonts.bodyBold, fontSize: 17, lineHeight: 22, color: puzzleColors.text, fontVariant: ["tabular-nums"] },
  painting: { flex: 1, alignItems: "center", justifyContent: "center" },
});
