import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, StyleSheet, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { queryKeys } from "@/api/keys";
import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { ProgressBar } from "@/components/progress-bar";
import { SegmentedSwitch } from "@/components/segmented-switch";
import { type GalleryFilter, type GalleryItem, galleryItems, unlockedCount } from "@/features/gallery/gallery-items";
import { PaintingCard } from "@/features/gallery/painting-card";
import { PaintingModal } from "@/features/gallery/painting-modal";
import { requestStepFocus } from "@/features/map/step-focus";
import { TOP_BAR_HEIGHT, TopBar } from "@/features/map/top-bar";
import { usePlayJourney } from "@/features/offline/use-play-journey";
import { colors, playFonts, spacing } from "@/theme";

const PADDING = spacing.xl;
const GAP = spacing.lg;
/** On a tablet the cards stop growing. */
const MAX_CARD = 260;

/**
 * The player's gallery (specs/018-gallery): every painting of the map in two columns, unlocked ones
 * (revealed) on show, the rest under a curtain. A tap opens the painting's popup.
 */
export default function GalleryScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();
  // With the offline solves on top (specs/030-offline-play).
  const { query: journey, data: journeyData, pendingSync } = usePlayJourney();
  const [filter, setFilter] = useState<GalleryFilter>("all");
  const [selected, setSelected] = useState<GalleryItem | null>(null);
  const [open, setOpen] = useState(false);

  const sections = journeyData?.sections;
  const items = useMemo(() => galleryItems(sections ?? [], filter), [sections, filter]);
  const total = sections?.length ?? 0;
  const unlocked = unlockedCount(sections ?? []);
  const cardWidth = Math.min((width - 2 * PADDING - GAP) / 2, MAX_CARD);
  // The popup shows the painting as it is now (a refetch may have opened it meanwhile).
  const selectedSection = sections?.find((section) => section.section_id === selected?.section.section_id) ?? selected?.section ?? null;

  const onUrlExpired = useCallback(() => void queryClient.invalidateQueries({ queryKey: queryKeys.journeyAll }), [queryClient]);
  const close = useCallback(() => setOpen(false), []);
  const continueJourney = useCallback(() => {
    setOpen(false);
    requestStepFocus();
    router.navigate("/");
  }, []);

  const title = (
    <AppText style={styles.title} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit>
      {t("gallery.title")}
    </AppText>
  );
  const player = journeyData?.player;

  return (
    <SafeAreaView style={styles.root} edges={["top"]}>
      {player ? (
        <TopBar coins={player.coins} cleanStreak={player.clean_streak} leading={title} pending={pendingSync} />
      ) : (
        <View style={styles.titleOnly}>{title}</View>
      )}

      {sections ? (
        <>
          <View style={styles.head}>
            <View style={styles.count}>
              <AppText style={styles.countText} maxFontSizeMultiplier={1.3}>
                {t("gallery.unlockedCount", { count: unlocked, total })}
              </AppText>
              <ProgressBar value={total > 0 ? unlocked / total : 0} />
            </View>
            <SegmentedSwitch
              options={[
                { value: "all", label: t("gallery.filters.all") },
                { value: "unlocked", label: t("gallery.filters.unlocked") },
                { value: "locked", label: t("gallery.filters.locked") },
              ]}
              value={filter}
              onChange={setFilter}
            />
          </View>
          <FlatList
            data={items}
            keyExtractor={(item) => item.section.section_id}
            numColumns={2}
            columnWrapperStyle={styles.row}
            contentContainerStyle={styles.grid}
            renderItem={({ item }) => (
              <PaintingCard
                section={item.section}
                width={cardWidth}
                onPress={() => {
                  setSelected(item);
                  setOpen(true);
                }}
                onUrlExpired={onUrlExpired}
              />
            )}
            ListEmptyComponent={
              <AppText style={styles.empty}>
                {total === 0 ? t("map.empty") : filter === "locked" ? t("gallery.emptyLocked") : t("gallery.emptyUnlocked")}
              </AppText>
            }
          />
        </>
      ) : journey.isError ? (
        <View style={styles.center}>
          <AppText variant="title" style={styles.centerText}>
            {t("loading.errorTitle")}
          </AppText>
          <AppText variant="caption" style={styles.centerText}>
            {journey.error.message}
          </AppText>
          <Button title={t("common.retry")} onPress={() => void journey.refetch()} />
        </View>
      ) : (
        <ActivityIndicator style={styles.center} color={colors.gold} size="large" />
      )}

      <PaintingModal
        visible={open}
        section={selectedSection}
        number={selected?.number ?? 0}
        onClose={close}
        onContinue={continueJourney}
        onUrlExpired={onUrlExpired}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  title: { fontFamily: playFonts.heading, fontSize: 34, color: colors.text },
  titleOnly: { height: TOP_BAR_HEIGHT, justifyContent: "center", paddingHorizontal: spacing.lg },
  head: { gap: spacing.lg, paddingHorizontal: PADDING, paddingTop: spacing.xs, paddingBottom: spacing.md },
  count: { gap: spacing.sm },
  countText: { fontFamily: playFonts.bodyBold, fontSize: 20, lineHeight: 26, color: colors.accent },
  grid: { gap: spacing.lg, paddingHorizontal: PADDING, paddingTop: spacing.sm, paddingBottom: spacing.xl },
  row: { justifyContent: "center", gap: GAP },
  empty: { textAlign: "center", color: colors.textMuted, paddingHorizontal: spacing.lg, paddingTop: spacing.xxl },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, padding: spacing.xl },
  centerText: { textAlign: "center" },
});
