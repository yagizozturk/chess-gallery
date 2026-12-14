import { router, useIsFocused } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { type FlatList, Platform, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeInDown, FadeOutDown, useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import type { GuessResult, Journey, JourneySection } from "@/api/types";
import { AppText } from "@/components/app-text";
import { TAB_BAR_HEIGHT } from "@/components/tab-bar";
import { useToast } from "@/components/toast";
import { DECORATIONS_BUCKET, decorationsByBend } from "@/features/map/decorations";
import { FinalPainting, finalPaintingSize } from "@/features/map/final-painting";
import { GateArt } from "@/features/map/gate-art";
import { GuessModal } from "@/features/map/guess-modal";
import { KNIGHT_MARKER, KnightMarker } from "@/features/map/knight-marker";
import { MapBackdrop } from "@/features/map/map-backdrop";
import {
  buildMapRows,
  currentChapterId,
  type MapRow,
  PATH_DOT,
  pathDots,
  rowIndexAt,
  sectionAt,
  sidePlaces,
  STEP_SIZE,
  stepCenterX,
  stepDirection,
  stepState,
  type StepRow,
  type StepState,
} from "@/features/map/map-rows";
import { PaintingViewer, type Unveiling } from "@/features/map/painting-viewer";
import { pathButtonHeight } from "@/features/map/path-button";
import { BAND_HEIGHT, SectionBand } from "@/features/map/section-band";
import { sectionTheme } from "@/features/map/section-theme";
import { SideDecoration } from "@/features/map/side-decoration";
import { takeStepFocus } from "@/features/map/step-focus";
import { StepNode } from "@/features/map/step-node";
import { TOP_BAR_HEIGHT, TopBar } from "@/features/map/top-bar";
import { takePendingReveal, usePendingReveal } from "@/features/puzzle/pending-reveal";
import { supabase } from "@/lib/supabase";
import { darkMapColors, radius, spacing } from "@/theme";

/** Where on the screen the map puts the step it scrolls to, as a share of the visible height. */
const FOCUS_AT = 0.5;
/** Under the first section. The tab bar sits below the list, not over it. */
const LIST_BOTTOM = spacing.xxl;

/** Public URL of a decoration or gate file: no signing, so devices cache it by path. */
const decorationUrl = (path: string) => supabase.storage.from(DECORATIONS_BUCKET).getPublicUrl(path).data.publicUrl;

/** A panel opened for a section. The id stays while the panel fades out. */
type SectionPanel = { sectionId: string | null; open: boolean };
const CLOSED: SectionPanel = { sectionId: null, open: false };
/** The viewer, opened by a tap or (unveiling, coins) by the moment the painting is won. */
type ViewerPanel = SectionPanel & { unveiling: Unveiling | null; coins: number };

type JourneyMapProps = { journey: Journey; onUrlExpired: () => void };

/**
 * The whole journey as one list on a dark wall, climbed from the bottom: each section from its gate up
 * to its painting, the next section above it. The band at the top follows the section in the middle.
 */
export function JourneyMap({ journey, onUrlExpired }: JourneyMapProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { width, height: windowHeight } = useWindowDimensions();
  const listRef = useRef<FlatList<MapRow>>(null);
  const pending = usePendingReveal();

  const { sections } = journey;
  const rows = useMemo(() => buildMapRows(sections, width), [sections, width]);
  const currentId = currentChapterId(journey);
  const currentRow = rows.find((row) => row.key === currentId);

  const [viewportHeight, setViewportHeight] = useState(0);
  // Before the list is measured (the very first scroll position): the window less the bars around it.
  const visibleHeight =
    viewportHeight > 0 ? viewportHeight : windowHeight - insets.top - TOP_BAR_HEIGHT - BAND_HEIGHT - TAB_BAR_HEIGHT - insets.bottom;

  // Open on the step to play, near the middle, without a visible scroll. With nothing left to play, on
  // the first step of the section the server points to.
  const [firstRow] = useState(() => {
    const target =
      currentRow ?? rows.find((row) => row.key === sections.find((s) => s.section_id === journey.focus_section_id)?.chapters[0]?.chapter_id);
    if (!target) return 0;
    return rowIndexAt(rows, target.offset + target.centerY - visibleHeight * FOCUS_AT);
  });

  // The scroll position, for the wall (UI thread) and for decisions in JS.
  const scrollOffset = useSharedValue(rows[firstRow]?.offset ?? 0);
  const scrollY = useRef(rows[firstRow]?.offset ?? 0);
  const [bandSection, setBandSection] = useState(() => sectionAt(rows, scrollY.current, visibleHeight));
  const [direction, setDirection] = useState<"up" | "down" | null>(null);
  const [guess, setGuess] = useState<SectionPanel>(CLOSED);
  const [viewer, setViewer] = useState<ViewerPanel>({ ...CLOSED, unveiling: null, coins: 0 });
  /** The viewer to open once the guess modal is gone. */
  const [nextViewer, setNextViewer] = useState<ViewerPanel | null>(null);
  const [lift, setLift] = useState<{ sectionId: string; tileIndex: number; guessUnlocked: boolean } | null>(null);

  const followScroll = useCallback(() => {
    setBandSection(sectionAt(rows, scrollY.current, visibleHeight));
    if (viewportHeight > 0) {
      setDirection(currentRow ? stepDirection(currentRow, scrollY.current, visibleHeight) : null);
    }
  }, [rows, currentRow, viewportHeight, visibleHeight]);

  const onScrolled = useCallback(
    (y: number) => {
      scrollY.current = y;
      followScroll();
    },
    [followScroll],
  );
  const scrollHandler = useAnimatedScrollHandler(
    {
      onScroll: (event) => {
        scrollOffset.value = event.contentOffset.y;
        scheduleOnRN(onScrolled, event.contentOffset.y);
      },
    },
    [onScrolled],
  );

  // The step to play can move without a scroll (a solve, a guess).
  useEffect(followScroll, [followScroll]);

  const scrollToRow = useCallback(
    (row: MapRow) => {
      const offset = row.offset + row.centerY - visibleHeight * FOCUS_AT;
      listRef.current?.scrollToOffset({ offset: Math.max(0, offset), animated: true });
    },
    [visibleHeight],
  );

  // Sent here by another screen (the gallery) to carry on: bring the step to play into view.
  useEffect(() => {
    if (focused && takeStepFocus() && currentRow) scrollToRow(currentRow);
  }, [focused, currentRow, scrollToRow]);

  const announceGuess = useCallback(() => toast.show({ title: t("section.newGuess"), tone: "gold" }), [toast, t]);

  // Back from a solved puzzle: once the new tile is in the data, its cloth lifts in the band, the next
  // step comes into view if it is not, and a regained guess is announced.
  useEffect(() => {
    if (!pending || !focused) return;
    const section = sections.find((s) => s.section_id === pending.sectionId);
    if (section && pending.tileIndex !== null && !section.tiles.some((tile) => tile.tile_index === pending.tileIndex)) return;
    const reveal = takePendingReveal();
    if (!reveal || !section) return;
    const { tileIndex, guessUnlocked } = reveal;
    // The final step: the whole painting opens full screen, its last cloth lifting there unless the
    // painting was guessed (and so uncovered) before.
    if (tileIndex !== null && section.tiles_open >= section.total_tiles) {
      const unveiling = section.guessed_correctly ? null : { tileIndex };
      setViewer({ sectionId: section.section_id, open: true, unveiling, coins: 0 });
      return;
    }
    if (tileIndex !== null && !section.revealed) setLift({ sectionId: section.section_id, tileIndex, guessUnlocked });
    else if (guessUnlocked) announceGuess();
    const next = rows.find((row) => row.key === section.next_chapter_id);
    if (next && stepDirection(next, scrollY.current, visibleHeight)) scrollToRow(next);
  }, [pending, focused, sections, rows, visibleHeight, scrollToRow, announceGuess]);

  // The notice covers part of the band, so it waits for the cloth.
  const onLiftDone = useCallback(() => {
    setLift(null);
    if (lift?.guessUnlocked) announceGuess();
  }, [lift, announceGuess]);

  // The band shows another section: there is no cloth to lift in sight.
  const bandSectionId = sections[bandSection]?.section_id;
  useEffect(() => {
    if (lift && lift.sectionId !== bandSectionId) onLiftDone();
  }, [lift, bandSectionId, onLiftDone]);

  const openPainting = (sectionId: string) => setViewer({ sectionId, open: true, unveiling: null, coins: 0 });

  const onStepPress = (section: JourneySection, row: StepRow, state: StepState) => {
    const chapter = section.chapters[row.stepIndex]!;
    if (state === "current" || state === "open") {
      router.push({
        pathname: "/puzzle/[chapterId]",
        params: {
          chapterId: chapter.chapter_id,
          sectionId: section.section_id,
          n: String(chapter.order_index),
          total: String(section.total_tiles),
        },
      });
    } else if (section.status === "locked") {
      toast.show({ title: t("map.lockedTitle"), message: t("map.lockedMessage"), tone: "info" });
    } else {
      toast.show({ title: t(state === "completed" ? "section.completedStep" : "section.lockedStep"), tone: "info" });
    }
  };

  const onGuessClosed = (result: GuessResult | null) => {
    setGuess((panel) => ({ ...panel, open: false }));
    if (!result?.is_correct || !guess.sectionId) return;
    const next: ViewerPanel = { sectionId: guess.sectionId, open: true, unveiling: "all", coins: result.coins };
    // iOS cannot present a modal while another one is leaving: onDismissed opens it there.
    if (Platform.OS === "ios") setNextViewer(next);
    else setViewer(next);
  };

  const onGuessDismissed = () => {
    if (!nextViewer) return;
    setViewer(nextViewer);
    setNextViewer(null);
  };

  const onViewerClosed = () => {
    setViewer((panel) => ({ ...panel, open: false, coins: 0 }));
    // Held back until now: a toast would be under the viewer.
    if (viewer.coins > 0) toast.show({ title: t("common.coins", { count: viewer.coins }), tone: "gold" });
  };

  const renderStep = (row: StepRow) => {
    const section = sections[row.sectionIndex]!;
    const theme = sectionTheme(row.sectionIndex);
    const chapter = section.chapters[row.stepIndex]!;
    const steps = section.chapters.length;
    const state = stepState(chapter, section, currentId);
    const x = stepCenterX(row.slot, steps, width);
    const places = sidePlaces(steps, width);
    const decorations = decorationsByBend(section.decorations, places.length, decorationUrl);
    // The path below this step is walked once the step under it is solved.
    const walked = section.chapters[row.stepIndex - 1]?.completed ?? false;
    const press = () => onStepPress(section, row, state);

    let node;
    if (row.slot === 0) {
      const frame = finalPaintingSize(section);
      const playable = state === "current" || state === "open";
      node = (
        <>
          <View style={[styles.place, { left: x - frame.width / 2, top: row.centerY - frame.height / 2 }]}>
            <FinalPainting section={section} onPress={() => openPainting(section.section_id)} onUrlExpired={onUrlExpired} />
          </View>
          {playable ? (
            // In front of the painting's lower left corner.
            <View
              style={[
                styles.place,
                {
                  left: x - frame.width / 2 - KNIGHT_MARKER.center.x + 4,
                  top: row.centerY + frame.height / 2 - KNIGHT_MARKER.center.y - 6,
                },
              ]}
            >
              <KnightMarker
                onPress={press}
                accessibilityLabel={t("section.finalReveal")}
                accessibilityState={{ selected: state === "current" }}
              />
            </View>
          ) : null}
        </>
      );
    } else {
      const knight = state === "current";
      node = (
        <View
          style={[
            styles.place,
            knight
              ? { left: x - KNIGHT_MARKER.center.x, top: row.centerY - KNIGHT_MARKER.center.y }
              : { left: x - STEP_SIZE / 2, top: row.centerY - pathButtonHeight(STEP_SIZE) / 2 },
          ]}
        >
          <StepNode number={chapter.order_index} type={chapter.type} state={state} theme={theme} onPress={press} />
        </View>
      );
    }

    return (
      <View style={{ height: row.height }}>
        {pathDots(row.slot, steps, width).map((dot, i) => (
          <View
            key={i}
            pointerEvents="none"
            style={[styles.dot, { left: dot.x - PATH_DOT / 2, top: dot.y - PATH_DOT / 2, backgroundColor: walked ? darkMapColors.dot : darkMapColors.dotAhead }]}
          />
        ))}
        {places.map((place, bend) => {
          const decoration = place.slot === row.slot ? decorations[bend] : null;
          return decoration ? <SideDecoration key={bend} decoration={decoration} place={place} /> : null;
        })}
        {node}
      </View>
    );
  };

  const renderRow = ({ item: row }: { item: MapRow }) => {
    if (row.type === "step") return renderStep(row);
    const gate = sections[row.sectionIndex]!.gate;
    if (row.type === "gate" && gate) return <GateArt gate={gate} uri={decorationUrl(gate.path)} width={width} height={row.height} />;
    return <View style={{ height: row.height }} />;
  };

  const band = sections[bandSection]!;
  const viewerIndex = sections.findIndex((section) => section.section_id === viewer.sectionId);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {focused ? <StatusBar style="light" /> : null}
      <TopBar coins={journey.player.coins} cleanStreak={journey.player.clean_streak} />
      <SectionBand
        section={band}
        number={bandSection + 1}
        theme={sectionTheme(bandSection)}
        holdReveal={(guess.open && guess.sectionId === band.section_id) || nextViewer?.sectionId === band.section_id}
        liftTileIndex={lift?.sectionId === band.section_id ? lift.tileIndex : null}
        onLiftDone={onLiftDone}
        onGuess={() => setGuess({ sectionId: band.section_id, open: true })}
        onOpenPainting={() => openPainting(band.section_id)}
        onUrlExpired={onUrlExpired}
      />
      <View style={styles.list}>
        <MapBackdrop scrollY={scrollOffset} />
        <Animated.FlatList
          ref={listRef}
          data={rows}
          renderItem={renderRow}
          keyExtractor={(row) => row.key}
          getItemLayout={(_, index) => ({ index, length: rows[index]!.height, offset: rows[index]!.offset })}
          initialScrollIndex={firstRow}
          initialNumToRender={12}
          windowSize={7}
          // Knights, dots and decorations reach out of their rows: clipped rows (Android's default) would
          // make them pop in.
          removeClippedSubviews={false}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={<View style={{ height: LIST_BOTTOM }} />}
          onLayout={(event) => setViewportHeight(event.nativeEvent.layout.height)}
          scrollEventThrottle={16}
          onScroll={scrollHandler}
        />
      </View>

      {currentRow && direction ? (
        <Animated.View
          entering={FadeInDown.duration(200)}
          exiting={FadeOutDown.duration(160)}
          pointerEvents="box-none"
          style={styles.returnHost}
        >
          <Pressable
            onPress={() => scrollToRow(currentRow)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.returnButton, pressed && styles.pressed]}
          >
            <SymbolView
              name={direction === "up" ? { ios: "arrow.up", android: "arrow_upward" } : { ios: "arrow.down", android: "arrow_downward" }}
              size={17}
              tintColor={darkMapColors.buttonIcon}
            />
            <AppText variant="button" style={styles.returnText}>
              {t("map.returnToStep")}
            </AppText>
          </Pressable>
        </Animated.View>
      ) : null}

      {guess.sectionId ? <GuessModal sectionId={guess.sectionId} visible={guess.open} onClose={onGuessClosed} onDismissed={onGuessDismissed} /> : null}
      <PaintingViewer
        section={sections[viewerIndex]}
        number={viewerIndex + 1}
        theme={sectionTheme(Math.max(0, viewerIndex))}
        visible={viewer.open}
        unveiling={viewer.unveiling}
        onClose={onViewerClosed}
        onUrlExpired={onUrlExpired}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: darkMapColors.background },
  list: { flex: 1, overflow: "hidden" },
  place: { position: "absolute" },
  dot: { position: "absolute", width: PATH_DOT, height: PATH_DOT, borderRadius: PATH_DOT / 2 },
  returnHost: { position: "absolute", left: 0, right: 0, bottom: spacing.lg, alignItems: "center" },
  returnButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: 46,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    backgroundColor: darkMapColors.button,
    borderBottomWidth: 3,
    borderBottomColor: darkMapColors.buttonEdge,
  },
  returnText: { color: darkMapColors.buttonText },
  pressed: { transform: [{ scale: 0.96 }] },
});
