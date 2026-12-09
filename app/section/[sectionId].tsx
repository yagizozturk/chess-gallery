import { useQueryClient } from "@tanstack/react-query";
import { router, useIsFocused, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";

import { useJourney } from "@/api/journey";
import { queryKeys } from "@/api/keys";
import { useSectionState } from "@/api/sections";
import type { GuessResult, SectionState } from "@/api/types";
import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { useToast } from "@/components/toast";
import { PaintingFrame, ParchmentBackground } from "@/features/map/art";
import { CollectionBadge, isFullCollection } from "@/features/map/collection-badge";
import { GuessModal } from "@/features/map/guess-modal";
import { frameThickness, paintingBox } from "@/features/map/layout";
import { type StepState, StepNode, stepSize } from "@/features/map/step-node";
import { TileMosaic } from "@/features/map/tile-mosaic";
import { WindingPath } from "@/features/map/winding-path";
import { takePendingReveal, usePendingReveal } from "@/features/puzzle/pending-reveal";
import { colors, fonts, mapColors, spacing } from "@/theme";

const STEP_SPACING = 90;
const PAINTING_TOP = spacing.lg;
/** Frame height of the painting once scrolled away: small, pinned at the top. */
const PINNED_HEIGHT = 104;

export default function SectionMapScreen() {
  const { t } = useTranslation();
  const { sectionId } = useLocalSearchParams<{ sectionId: string }>();
  const toast = useToast();
  const queryClient = useQueryClient();
  const focused = useIsFocused();
  const state = useSectionState(sectionId ?? null);
  const journey = useJourney();
  const { width: screenWidth } = useWindowDimensions();
  const scrollRef = useAnimatedRef<Animated.ScrollView>();
  const [guessOpen, setGuessOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [pinned, setPinned] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [liftTile, setLiftTile] = useState<number | null>(null);
  const pending = usePendingReveal(sectionId);

  const sections = journey.data?.sections ?? [];
  const position = sections.findIndex((s) => s.section_id === sectionId);
  const nextSection = position >= 0 ? sections.slice(position + 1).find((s) => s.status !== "locked") : undefined;

  const refreshUrls = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.sectionStateAll(sectionId ?? "none") });
  };

  const data = state.data;

  // Geometry: the painting on top, then the steps climbing from the bottom (step 1) up to the final.
  const paintingWidth = Math.min(300, Math.round(screenWidth * 0.74));
  const box = data ? paintingBox(paintingWidth, data.painting) : { width: paintingWidth, height: paintingWidth };
  const thickness = frameThickness(paintingWidth);
  const frameHeight = box.height + thickness * 2;
  const paintingBottom = PAINTING_TOP + frameHeight + 4;
  const chapters = data?.chapters ?? [];
  const count = chapters.length;
  const stepsTop = paintingBottom + 100;
  const amplitude = Math.min(110, screenWidth * 0.26);
  const steps = chapters.map((chapter, i) => ({
    chapter,
    center: {
      x: screenWidth / 2 + (chapter.is_final ? 0 : amplitude * Math.sin((i + 1) * 0.95)),
      y: stepsTop + (count - 1 - i) * STEP_SPACING, // step 1 is the lowest
    },
  }));
  const contentHeight = stepsTop + Math.max(0, count - 1) * STEP_SPACING + 140;
  const activeIndex = chapters.findIndex((c) => c.chapter_id === data?.next_chapter_id);

  // The painting shrinks as the map scrolls, until it is small and pinned at the top; scrolled back to
  // the top it is full size again. Shrinking over exactly the height it loses keeps its bottom edge
  // on the path. A tap on the pinned painting enlarges it; dragging the map shrinks it again.
  const pinnedScale = Math.min(1, PINNED_HEIGHT / frameHeight);
  const collapseDistance = Math.max(1, frameHeight * (1 - pinnedScale));
  const scrollY = useSharedValue(0);
  const enlarge = useSharedValue(0);

  useEffect(() => {
    enlarge.value = withTiming(expanded ? 1 : 0, { duration: 280 });
  }, [enlarge, expanded]);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
    onBeginDrag: () => {
      if (enlarge.value > 0) scheduleOnRN(setExpanded, false);
    },
  });

  useAnimatedReaction(
    () => scrollY.value > collapseDistance * 0.6,
    (isPinned, was) => {
      if (isPinned !== was) scheduleOnRN(setPinned, isPinned);
    },
  );

  const paintingStyle = useAnimatedStyle(() => {
    const byScroll = interpolate(scrollY.value, [0, collapseDistance], [1, pinnedScale], Extrapolation.CLAMP);
    const scale = byScroll + (1 - byScroll) * enlarge.value;
    // Scale from the top edge, not the centre.
    return { transform: [{ translateY: (-frameHeight * (1 - scale)) / 2 }, { scale }] };
  });
  const backdropStyle = useAnimatedStyle(() => ({ opacity: 0.45 * enlarge.value }));
  // Parchment under the pinned painting, so the steps slide beneath paper rather than the frame.
  const bandHeight = PAINTING_TOP + PINNED_HEIGHT + 36;
  const bandStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [collapseDistance * 0.5, collapseDistance], [0, 1], Extrapolation.CLAMP),
  }));

  // Open with the active step in the middle of the view (the painting then waits, small, at the top).
  useEffect(() => {
    if (!data || scrolled || viewportHeight === 0) return;
    const active = activeIndex >= 0 ? steps[activeIndex] : undefined;
    const target = active ? active.center.y - viewportHeight * 0.55 : 0;
    const max = Math.max(0, contentHeight - viewportHeight);
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: Math.min(max, Math.max(0, target)), animated: false }));
    setScrolled(true);
  }, [data, scrolled, activeIndex, steps, viewportHeight, contentHeight, scrollRef]);

  // Back from a solved puzzle: once the new tile is in the data, its cloth lifts (the painting is
  // enlarged for it if pinned), and a regained guess is announced.
  useEffect(() => {
    if (!pending || !data || !focused || !sectionId) return;
    if (pending.tileIndex !== null && !data.tiles.some((tile) => tile.tile_index === pending.tileIndex)) return;
    const reveal = takePendingReveal(sectionId);
    if (!reveal) return;
    if (reveal.tileIndex !== null && !data.revealed) {
      setLiftTile(reveal.tileIndex);
      if (pinned) setExpanded(true);
    }
    if (reveal.guessUnlocked) toast.show({ title: t("section.newGuess"), tone: "gold" });
  }, [pending, data, focused, sectionId, pinned, toast, t]);

  const onLiftDone = useCallback(() => {
    setLiftTile(null);
    setTimeout(() => setExpanded(false), 700);
  }, []);

  const stepState = (index: number): StepState => {
    const chapter = chapters[index]!;
    if (chapter.completed) return "completed";
    return index === activeIndex ? "active" : "locked";
  };

  const onStepPress = (index: number) => {
    const s = stepState(index);
    const chapter = chapters[index]!;
    if (s === "active" && sectionId) {
      router.push({
        pathname: "/puzzle/[chapterId]",
        params: { chapterId: chapter.chapter_id, sectionId, n: String(chapter.order_index), total: String(count) },
      });
    } else {
      toast.show({ title: t(s === "completed" ? "section.completedStep" : "section.lockedStep"), tone: "info" });
    }
  };

  const onGuessClosed = (result: GuessResult | null) => {
    setGuessOpen(false);
    if (result?.is_correct && result.coins > 0) {
      toast.show({ title: t("common.coins", { count: result.coins }), tone: "gold" });
    }
  };

  const title = data?.painting.title ?? t("map.paintingN", { n: (data?.order_index ?? position + 1) || 1 });

  return (
    <View style={styles.root}>
      <ParchmentBackground />
      <SafeAreaView style={styles.fill} edges={["top"]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.back} accessibilityRole="button" accessibilityLabel={t("common.back")}>
            <SymbolView name={{ ios: "chevron.left", android: "arrow_back" }} size={20} tintColor={colors.navy} />
          </Pressable>
          <View style={styles.headerText}>
            <AppText style={styles.headerTitle} numberOfLines={1}>
              {title}
            </AppText>
            {data ? (
              <View style={styles.headerSubtitleRow}>
                <AppText variant="caption" style={styles.headerSubtitle}>
                  {data.painting.artist ?? t("map.progress", { open: data.tiles_open, total: data.total_tiles })}
                </AppText>
                {isFullCollection(data) ? <CollectionBadge /> : null}
              </View>
            ) : null}
          </View>
          <View style={styles.headerSpacer} />
        </View>

        {data ? (
          <GuessBar
            state={data}
            nextSectionId={nextSection?.section_id}
            onGuess={() => setGuessOpen(true)}
            onNext={(id) => router.replace({ pathname: "/section/[sectionId]", params: { sectionId: id } })}
          />
        ) : null}

        {state.isPending ? (
          <View style={styles.center}>
            <ActivityIndicator color={mapColors.ink} size="large" />
          </View>
        ) : state.isError ? (
          <View style={styles.center}>
            <AppText variant="caption">{state.error.message}</AppText>
            <Button title={t("common.retry")} onPress={() => void state.refetch()} />
          </View>
        ) : data ? (
          <View style={styles.fill}>
            <Animated.ScrollView
              ref={scrollRef}
              onScroll={scrollHandler}
              scrollEventThrottle={16}
              contentContainerStyle={{ height: contentHeight }}
              onLayout={(event) => setViewportHeight(event.nativeEvent.layout.height)}
            >
              <WindingPath
                width={screenWidth}
                height={contentHeight}
                points={[...steps.map((s) => s.center), { x: screenWidth / 2, y: paintingBottom - 20 }]}
                travelledUntil={activeIndex >= 0 ? activeIndex : count}
              />
              {steps.map((step, index) => {
                const s = stepState(index);
                const size = stepSize(s, step.chapter.is_final);
                return (
                  <View
                    key={step.chapter.chapter_id}
                    style={[styles.step, { left: step.center.x - 70, top: step.center.y - size / 2 }]}
                  >
                    <StepNode
                      number={step.chapter.order_index}
                      state={s}
                      isFinal={step.chapter.is_final}
                      onPress={() => onStepPress(index)}
                    />
                  </View>
                );
              })}
            </Animated.ScrollView>

            <Animated.View pointerEvents="none" style={[styles.band, { height: bandHeight }, bandStyle]}>
              <Svg width="100%" height="100%">
                <Defs>
                  <LinearGradient id="band" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={mapColors.parchment} stopOpacity={1} />
                    <Stop offset="0.72" stopColor={mapColors.parchment} stopOpacity={0.96} />
                    <Stop offset="1" stopColor={mapColors.parchment} stopOpacity={0} />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height="100%" fill="url(#band)" />
              </Svg>
            </Animated.View>

            <Animated.View
              pointerEvents={expanded ? "auto" : "none"}
              style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]}
            >
              <Pressable style={StyleSheet.absoluteFill} onPress={() => setExpanded(false)} />
            </Animated.View>

            <Animated.View pointerEvents="box-none" style={[styles.painting, { top: PAINTING_TOP }, paintingStyle]}>
              <Pressable
                onPress={() => (pinned || expanded) && setExpanded((value) => !value)}
                accessibilityRole="imagebutton"
                accessibilityLabel={title}
              >
                <PaintingFrame variant={data.revealed ? "completed" : "active"} thickness={thickness}>
                  <TileMosaic
                    rows={data.grid_rows}
                    cols={data.grid_cols}
                    width={box.width}
                    height={box.height}
                    tiles={data.tiles}
                    fullImageUrl={data.painting.full_image_url}
                    // Keep the covers on while the guess result is shown; they lift when it closes.
                    revealed={data.revealed && !guessOpen}
                    onUrlExpired={refreshUrls}
                    liftTileIndex={liftTile}
                    onLiftDone={onLiftDone}
                  />
                </PaintingFrame>
              </Pressable>
            </Animated.View>
          </View>
        ) : null}
      </SafeAreaView>
      {sectionId ? <GuessModal sectionId={sectionId} visible={guessOpen} onClose={onGuessClosed} /> : null}
    </View>
  );
}

type GuessBarProps = {
  state: SectionState;
  nextSectionId: string | undefined;
  onGuess: () => void;
  onNext: (sectionId: string) => void;
};

/** "Guess the Painting" when a guess is available, the wait otherwise, "Next painting" once guessed. */
function GuessBar({ state, nextSectionId, onGuess, onNext }: GuessBarProps) {
  const { t } = useTranslation();

  if (state.guessed_correctly) {
    return nextSectionId ? (
      <View style={styles.guessBar}>
        <Button title={t("section.nextPainting")} onPress={() => onNext(nextSectionId)} />
      </View>
    ) : null;
  }
  if (state.revealed) return null; // every tile open: nothing left to guess

  const label = state.can_guess
    ? t("section.guess")
    : state.tiles_open === 0
      ? t("section.guessNeedsTile")
      : t("section.guessIn", { count: state.tiles_until_next_guess });

  return (
    <View style={styles.guessBar}>
      <Button
        title={label}
        variant={state.can_guess ? "primary" : "secondary"}
        disabled={!state.can_guess}
        icon={<SymbolView name={{ ios: "paintpalette.fill", android: "palette" }} size={18} tintColor={state.can_guess ? colors.goldLight : colors.navySoft} />}
        onPress={onGuess}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: mapColors.parchment },
  fill: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg, paddingTop: spacing.xs, gap: spacing.md },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(251, 247, 238, 0.85)",
  },
  headerSpacer: { width: 40 },
  headerText: { flex: 1, alignItems: "center" },
  headerTitle: { fontFamily: fonts.displayBold, fontSize: 24, lineHeight: 28, color: colors.navy },
  headerSubtitleRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  headerSubtitle: { color: mapColors.ink },
  guessBar: { paddingHorizontal: spacing.xl, paddingTop: spacing.md, paddingBottom: spacing.sm },
  painting: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    shadowColor: "#000",
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  backdrop: { backgroundColor: mapColors.ink },
  band: { position: "absolute", top: 0, left: 0, right: 0 },
  step: { position: "absolute", width: 140, alignItems: "center" },
});
