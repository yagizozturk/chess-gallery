import { Redirect, router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ScreenHeader } from "@/components/screen-header";
import { BASICS_SECTION_ID, basicsSection } from "@/features/basics/basics-section";
import { canOpenLesson } from "@/features/basics/basics-state";
import { LessonPlay } from "@/features/basics/lesson-play";
import { findLesson, LESSONS } from "@/features/basics/lessons";
import { basicsStore } from "@/features/basics/store";
import { TileOpening } from "@/features/basics/tile-opening";
import { useBasics, useUserId } from "@/features/basics/use-basics";
import type { LessonResult } from "@/features/basics/use-lesson-player";
import { setPendingReveal } from "@/features/puzzle/pending-reveal";
import { track } from "@/lib/analytics";
import { useArrived } from "@/lib/use-arrived";
import { colors } from "@/theme";

const ALL = LESSONS.map(({ id }) => id);

/**
 * A lesson of "Learn the Basics" (specs/038-learn-the-basics): the board, then its tile of the painting, then
 * Next brings the next one on the same screen. Back goes to the map at any time and asks nothing: there is
 * nothing to lose. Everything is on the phone, so it plays without a connection.
 */
export default function LessonScreen() {
  const { t } = useTranslation();
  const { lessonId } = useLocalSearchParams<{ lessonId: string }>();
  const userId = useUserId();
  const basics = useBasics();
  const arrived = useArrived();
  /** visit: the same lesson again is a fresh board. */
  const [current, setCurrent] = useState({ id: lessonId, visit: 0 });
  /** The lesson on the board is done. first: its tile opens now. */
  const [opened, setOpened] = useState<{ first: boolean } | null>(null);

  const found = findLesson(current.id);
  const open = found !== null && canOpenLesson(basics, current.id);
  useEffect(() => {
    if (open && userId && basics.kind === "active" && basicsStore().start(userId)) track("basics_started", {});
  }, [open, userId, basics.kind]);

  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));

  if (!found || !open) {
    return basics.kind === "loading" ? (
      <View style={styles.center}>
        <ActivityIndicator color={colors.gold} size="large" />
      </View>
    ) : (
      <Redirect href="/" />
    );
  }

  const { lesson, index } = found;
  const done = basics.kind === "active" ? basics.done : ALL;

  const onDone = ({ wrong, durationMs }: LessonResult) => {
    // Played again, or finished on another phone: nothing opens and nothing is counted.
    const first = basics.kind === "active" && !done.includes(lesson.id) && userId !== null && basicsStore().complete(userId, lesson.id);
    if (first) {
      setPendingReveal({ sectionId: BASICS_SECTION_ID, chapterId: lesson.id, tileIndex: lesson.tile });
      track("basics_lesson_completed", { lesson: lesson.id, wrong, duration_ms: durationMs });
      if (basicsStore().get(userId)?.outcome === "finished") track("basics_completed", {});
    }
    setOpened({ first });
  };

  const onNext = () => {
    const next = LESSONS[index + 1];
    if (!next || !canOpenLesson(basics, next.id)) {
      leave();
      return;
    }
    setOpened(null);
    setCurrent(({ visit }) => ({ id: next.id, visit: visit + 1 }));
  };

  const section = basicsSection(done);
  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.fill} edges={["top", "bottom"]}>
        <ScreenHeader title={t("basics.title")} onBack={leave} />
        <View style={styles.fill}>
          {/* A tile lies over the board: nothing under it is read aloud, Back above it still is. */}
          <View style={styles.fill} accessibilityElementsHidden={opened !== null} importantForAccessibility={opened ? "no-hide-descendants" : "auto"}>
            <LessonPlay key={current.visit} lesson={lesson} index={index} section={section} arrived={arrived} onDone={onDone} />
          </View>
          {opened ? <TileOpening lesson={lesson} index={index} first={opened.first} section={section} onNext={onNext} /> : null}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  fill: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
});
