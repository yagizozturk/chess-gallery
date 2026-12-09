import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, ScrollView, type ScrollViewInstance, StyleSheet, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useJourney } from "@/api/journey";
import { queryKeys } from "@/api/keys";
import { AppText } from "@/components/app-text";
import { Button } from "@/components/button";
import { useToast } from "@/components/toast";
import { ParchmentBackground } from "@/features/map/art";
import { JourneyStop } from "@/features/map/journey-stop";
import { frameThickness, paintingBox } from "@/features/map/layout";
import { WindingPath } from "@/features/map/winding-path";
import { colors, mapColors, spacing } from "@/theme";

const HEADER_HEIGHT = 120;
const PLAQUE_HEIGHT = 70;
const STOP_GAP = 72;

export default function MapScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const journey = useJourney();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [scrolledTo, setScrolledTo] = useState<string | null>(null);

  const sections = journey.data?.sections ?? [];
  const cardWidth = Math.min(230, Math.round(screenWidth * 0.56));

  // Stops zig-zag down the parchment; the route links the centres of their frames.
  let y = HEADER_HEIGHT;
  const stops = sections.map((section, index) => {
    const frameHeight = paintingBox(cardWidth, section.painting).height + frameThickness(cardWidth) * 2 + 4;
    const centerX = screenWidth * (index % 2 === 0 ? 0.4 : 0.6);
    const top = y;
    y += frameHeight + PLAQUE_HEIGHT + STOP_GAP;
    return { section, top, centerX, center: { x: centerX, y: top + frameHeight / 2 } };
  });
  const contentHeight = y;
  const activeIndex = stops.findIndex((stop) => stop.section.status === "active");
  const lastOpenIndex = activeIndex >= 0 ? activeIndex : stops.length - 1;

  // Open on the section being played.
  const focusId = journey.data?.focus_section_id ?? null;
  useEffect(() => {
    if (!focusId || scrolledTo === focusId) return;
    const stop = stops.find((s) => s.section.section_id === focusId);
    if (!stop) return;
    const target = Math.max(0, stop.top - screenHeight * 0.22);
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: target, animated: true }));
    setScrolledTo(focusId);
  }, [focusId, scrolledTo, stops, screenHeight]);

  const refreshUrls = () => void queryClient.invalidateQueries({ queryKey: queryKeys.journeyAll });

  return (
    <View style={styles.root}>
      <ParchmentBackground />
      <SafeAreaView style={styles.fill} edges={["top"]}>
        {journey.isPending ? (
          <View style={styles.center}>
            <ActivityIndicator color={mapColors.ink} size="large" />
          </View>
        ) : journey.isError ? (
          <View style={styles.center}>
            <AppText variant="title">{t("loading.errorTitle")}</AppText>
            <AppText variant="caption">{journey.error.message}</AppText>
            <Button title={t("common.retry")} onPress={() => void journey.refetch()} />
          </View>
        ) : (
          <ScrollView ref={scrollRef} contentContainerStyle={{ height: contentHeight + spacing.xxxl }}>
            <WindingPath
              width={screenWidth}
              height={contentHeight}
              points={stops.map((stop) => stop.center)}
              travelledUntil={lastOpenIndex}
            />
            <View style={styles.header}>
              <AppText variant="label" style={styles.eyebrow}>
                {t("map.eyebrow")}
              </AppText>
              <AppText variant="hero">{t("map.title")}</AppText>
            </View>
            {stops.length === 0 ? <AppText style={styles.empty}>{t("map.empty")}</AppText> : null}
            {stops.map((stop, index) => (
              <View
                key={stop.section.section_id}
                style={[styles.stop, { top: stop.top, left: stop.centerX - (cardWidth + 60) / 2, width: cardWidth + 60 }]}
              >
                <JourneyStop
                  section={stop.section}
                  number={index + 1}
                  width={cardWidth}
                  onUrlExpired={refreshUrls}
                  onPress={() => {
                    if (stop.section.status === "locked") {
                      toast.show({ title: t("map.lockedTitle"), message: t("map.lockedMessage"), tone: "info" });
                    } else {
                      router.push({ pathname: "/section/[sectionId]", params: { sectionId: stop.section.section_id } });
                    }
                  }}
                />
              </View>
            ))}
          </ScrollView>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: mapColors.parchment },
  fill: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, padding: spacing.xl },
  header: { position: "absolute", top: spacing.lg, left: spacing.xl, gap: spacing.xs },
  eyebrow: { color: mapColors.ink },
  empty: { textAlign: "center", marginTop: HEADER_HEIGHT, color: colors.textMuted },
  stop: { position: "absolute", alignItems: "center" },
});
