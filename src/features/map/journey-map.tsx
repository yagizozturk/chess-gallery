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
import { useToast } from "@/components/toast";
import { DECORATIONS_BUCKET, decorationsByBend } from "@/features/map/decorations";
import { GuessModal } from "@/features/map/guess-modal";
import {
  buildMapRows,
  currentChapterId,
  FINAL_SIZE,
  HEADER_HEIGHT,
  type MapRow,
  sectionIndexAt,
  sidePlaces,
  STEP_HEIGHT,
  STEP_SIZE,
  stepCenterX,
  stepDirection,
  stepState,
  type StepRow,
  type StepState,
} from "@/features/map/map-rows";
import { PaintingViewer, type Unveiling } from "@/features/map/painting-viewer";
import { pathButtonHeight } from "@/features/map/path-button";
import { SectionBand } from "@/features/map/section-band";
import { sectionTheme } from "@/features/map/section-theme";
import { SideDecoration } from "@/features/map/side-decoration";
import { StatBar } from "@/features/map/stat-bar";
import { StepNode } from "@/features/map/step-node";
import { StickyBands } from "@/features/map/sticky-bands";
import { takePendingReveal, usePendingReveal } from "@/features/puzzle/pending-reveal";
import { supabase } from "@/lib/supabase";
import { colors, radius, spacing } from "@/theme";

/** Room for the final step's label under its node. */
const STEP_WIDTH = 180;
/** Where on the screen the map puts the step it scrolls to, as a share of the height. */
const FOCUS_AT = 0.48;

/** Public URL of a decoration file: no signing, so devices cache it by path. */
const decorationUrl = (path: string) => supabase.storage.from(DECORATIONS_BUCKET).getPublicUrl(path).data.publicUrl;

/** A panel opened for a section. The id stays while the panel fades out. */
type SectionPanel = { sectionId: string | null; open: boolean };
const CLOSED: SectionPanel = { sectionId: null, open: false };
/** The viewer, opened by a tap or (unveiling, coins) by the moment the painting is won. */
type ViewerPanel = SectionPanel & { unveiling: Unveiling | null; coins: number };

type JourneyMapProps = { journey: Journey; onUrlExpired: () => void };

/** The whole journey as one list: each section's sticky band, then its steps, one section after another. */
export function JourneyMap({ journey, onUrlExpired }: JourneyMapProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { width, height: windowHeight } = useWindowDimensions();
  const listRef = useRef<FlatList<MapRow>>(null);
  const pending = usePendingReveal();

  const { sections } = journey;
  const map = useMemo(() => buildMapRows(sections), [sections]);
  const { rows, headerIndices } = map;
  const bandOffsets = useMemo(() => headerIndices.map((index) => rows[index]!.offset), [rows, headerIndices]);
  const currentId = currentChapterId(journey);
  const currentRow = rows.find((row) => row.key === currentId);

  // Open a few rows above the step to play, so it starts near the middle without a visible scroll. With
  // nothing left to play, open on the section the server points to.
  const [firstRow] = useState(() => {
    const rowsAbove = Math.max(1, Math.floor((windowHeight * FOCUS_AT - HEADER_HEIGHT) / STEP_HEIGHT));
    const current = rows.findIndex((row) => row.key === currentId);
    return current >= 0
      ? Math.max(0, current - rowsAbove)
      : Math.max(0, rows.findIndex((row) => row.key === journey.focus_section_id));
  });

  // The scroll position, for the bands (UI thread) and for decisions in JS.
  const scrollOffset = useSharedValue(rows[firstRow]?.offset ?? 0);
  const scrollY = useRef(rows[firstRow]?.offset ?? 0);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [topSection, setTopSection] = useState(() => sectionIndexAt(map, scrollY.current));
  const [direction, setDirection] = useState<"up" | "down" | null>(null);
  const [guess, setGuess] = useState<SectionPanel>(CLOSED);
  const [viewer, setViewer] = useState<ViewerPanel>({ ...CLOSED, unveiling: null, coins: 0 });
  /** The viewer to open once the guess modal is gone. */
  const [nextViewer, setNextViewer] = useState<ViewerPanel | null>(null);
  const [lift, setLift] = useState<{ sectionId: string; tileIndex: number; guessUnlocked: boolean } | null>(null);

  // The glass tab bar floats over the list: what is under it does not count as visible.
  const visibleHeight = viewportHeight - insets.bottom;

  const followScroll = useCallback(() => {
    setTopSection(sectionIndexAt(map, scrollY.current));
    if (viewportHeight > 0) {
      setDirection(currentRow ? stepDirection(currentRow, scrollY.current, visibleHeight) : null);
    }
  }, [map, currentRow, viewportHeight, visibleHeight]);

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
  const onLiftDone = () => {
    setLift(null);
    if (lift?.guessUnlocked) announceGuess();
  };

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
    } else if (state === "completed" && chapter.is_final) {
      openPainting(section.section_id);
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

  // The top section has two bands, the one in the list and the sticky one over it: only the latter lifts.
  const renderBand = (index: number, sticky: boolean) => {
    const section = sections[index]!;
    const id = section.section_id;
    return (
      <SectionBand
        section={section}
        number={index + 1}
        theme={sectionTheme(index)}
        holdReveal={(guess.open && guess.sectionId === id) || nextViewer?.sectionId === id}
        liftTileIndex={lift?.sectionId === id && sticky === (index === topSection) ? lift.tileIndex : null}
        onLiftDone={onLiftDone}
        onGuess={() => setGuess({ sectionId: id, open: true })}
        onOpenPainting={() => openPainting(id)}
        onUrlExpired={onUrlExpired}
      />
    );
  };

  const renderRow = ({ item: row }: { item: MapRow }) => {
    const section = sections[row.sectionIndex]!;
    const theme = sectionTheme(row.sectionIndex);
    if (row.type === "header") {
      // Under the sticky copy of the same band, this one is out of sight: hide it from screen readers.
      const covered = row.sectionIndex === topSection;
      return (
        <View accessibilityElementsHidden={covered} importantForAccessibility={covered ? "no-hide-descendants" : "auto"}>
          {renderBand(row.sectionIndex, false)}
        </View>
      );
    }

    const chapter = section.chapters[row.stepIndex]!;
    const steps = section.chapters.length;
    const state = stepState(chapter, section, currentId);
    const places = sidePlaces(steps, width);
    const decorations = decorationsByBend(section.decorations, places.length, decorationUrl);
    return (
      <View style={{ height: row.height, backgroundColor: theme.background }}>
        {places.map((place, bend) => {
          const decoration = place.stepIndex === row.stepIndex ? decorations[bend] : null;
          return decoration ? <SideDecoration key={bend} decoration={decoration} place={place} /> : null;
        })}
        <View
          pointerEvents="box-none"
          style={[
            styles.step,
            {
              left: stepCenterX(row.stepIndex, steps, width) - STEP_WIDTH / 2,
              top: row.centerY - pathButtonHeight(chapter.is_final ? FINAL_SIZE : STEP_SIZE) / 2,
            },
          ]}
        >
          <StepNode
            number={chapter.order_index}
            type={chapter.type}
            state={state}
            isFinal={chapter.is_final}
            theme={theme}
            onPress={() => onStepPress(section, row, state)}
          />
        </View>
      </View>
    );
  };

  const topTheme = sectionTheme(topSection);

  return (
    // The stat bar sits on the colour of the section at the top, so it reads as part of the map.
    <View style={[styles.root, { backgroundColor: topTheme.background, paddingTop: insets.top }]}>
      {focused ? <StatusBar style="dark" /> : null}
      <StatBar coins={journey.player.coins} cleanStreak={journey.player.clean_streak} />
      <View style={styles.list}>
        <Animated.FlatList
          ref={listRef}
          data={rows}
          renderItem={renderRow}
          keyExtractor={(row) => row.key}
          getItemLayout={(_, index) => ({ index, length: rows[index]!.height, offset: rows[index]!.offset })}
          initialScrollIndex={firstRow}
          initialNumToRender={12}
          windowSize={7}
          // A decoration reaches out of its row: clipped rows (Android's default) would make it pop in.
          removeClippedSubviews={false}
          showsVerticalScrollIndicator={false}
          style={{ backgroundColor: topTheme.background }}
          ListFooterComponent={
            <View style={{ height: spacing.xxl, backgroundColor: sectionTheme(sections.length - 1).background }} />
          }
          onLayout={(event) => setViewportHeight(event.nativeEvent.layout.height)}
          scrollEventThrottle={16}
          onScroll={scrollHandler}
        />
        <StickyBands scrollY={scrollOffset} offsets={bandOffsets} top={topSection} renderBand={(index) => renderBand(index, true)} />
      </View>

      {currentRow && direction ? (
        <Animated.View
          entering={FadeInDown.duration(200)}
          exiting={FadeOutDown.duration(160)}
          pointerEvents="box-none"
          style={[styles.returnHost, { bottom: insets.bottom + spacing.lg }]}
        >
          <Pressable
            onPress={() => scrollToRow(currentRow)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.returnButton, pressed && styles.pressed]}
          >
            <SymbolView
              name={direction === "up" ? { ios: "arrow.up", android: "arrow_upward" } : { ios: "arrow.down", android: "arrow_downward" }}
              size={17}
              tintColor={colors.goldLight}
            />
            <AppText variant="button" style={styles.returnText}>
              {t("map.returnToStep")}
            </AppText>
          </Pressable>
        </Animated.View>
      ) : null}

      {guess.sectionId ? <GuessModal sectionId={guess.sectionId} visible={guess.open} onClose={onGuessClosed} onDismissed={onGuessDismissed} /> : null}
      <PaintingViewer
        section={sections.find((section) => section.section_id === viewer.sectionId)}
        visible={viewer.open}
        unveiling={viewer.unveiling}
        onClose={onViewerClosed}
        onUrlExpired={onUrlExpired}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  list: { flex: 1, overflow: "hidden" },
  step: { position: "absolute", width: STEP_WIDTH, alignItems: "center" },
  returnHost: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  returnButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: 46,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    backgroundColor: colors.navy,
    borderWidth: 1.5,
    borderColor: colors.goldDark,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  returnText: { color: colors.textOnNavy },
  pressed: { transform: [{ scale: 0.96 }] },
});
