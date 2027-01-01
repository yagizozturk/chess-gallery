import * as Sharing from "expo-sharing";
import { type ReactNode, useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { PixelRatio, Platform, Share, StyleSheet, View } from "react-native";
import { captureRef } from "react-native-view-shot";

import type { JourneySection } from "@/api/types";
import { retryAlert } from "@/components/retry-alert";
import type { SectionTheme } from "@/features/map/section-theme";
import { CARD, ShareCard, type ShareCardHandle } from "@/features/share/share-card";
import { type ShareKind, shareGrid, shareMessage } from "@/features/share/share-text";
import { track } from "@/lib/analytics";
import { env } from "@/lib/env";
import { reportError } from "@/lib/error-tracking";
import { colors } from "@/theme";

/** The image's size in pixels: a phone's story / status format. */
const IMAGE = { width: 1080, height: 1920 } as const;

export type ShareMoment = {
  kind: ShareKind;
  /** Tiles open when the painting was won. */
  tilesOpen: number;
};

type Job = ShareMoment & {
  section: JourneySection;
  /** null: the painting of "Learn the Basics". */
  number: number | null;
  theme: SectionTheme;
};

/**
 * Share a won painting (specs/029-growth-basics): `share` draws the card where it cannot be seen
 * (`card`, to be put behind the screen's own content, an opaque wall over it so it never shows through
 * the screen's transparent parts), waits for its images, captures it at
 * 1080 × 1920 and opens the share sheet with the Wordle-style text. On iOS the image and the text go
 * together; Android's sheet takes the image only.
 */
export function useSharePainting(): { share: (job: Job) => void; busy: boolean; card: ReactNode } {
  const { t } = useTranslation();
  const [job, setJob] = useState<Job | null>(null);
  const cardRef = useRef<ShareCardHandle>(null);
  const running = useRef(false);

  const share = useCallback((next: Job) => {
    if (running.current) return;
    running.current = true;
    track("share_tapped", { kind: next.kind, section_number: next.number ?? 0 });
    setJob(next);
  }, []);

  const send = useCallback(async () => {
    if (!job) return;
    try {
      // iOS sizes the capture in points (times the screen's scale), Android in pixels.
      const scale = Platform.OS === "ios" ? PixelRatio.get() : 1;
      const uri = await captureRef(cardRef, {
        format: "jpg",
        quality: 0.92,
        width: IMAGE.width / scale,
        height: IMAGE.height / scale,
        result: "tmpfile",
      });
      const { section } = job;
      const open = job.kind === "complete" ? Array.from({ length: section.total_tiles }, (_, i) => i) : section.tiles.map((tile) => tile.tile_index);
      const headline =
        job.number === null
          ? t("share.textBasics", { count: section.chapters.length })
          : job.kind === "guess"
            ? t("share.textGuess", { n: job.number, open: job.tilesOpen, total: section.total_tiles })
            : t("share.textComplete", { n: job.number, count: section.chapters.length });
      const message = shareMessage({ headline, grid: shareGrid(section.grid_rows, section.grid_cols, open), url: env.appStoreUrl });
      if (Platform.OS === "ios") {
        await Share.share({ url: uri, message });
      } else if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: "image/jpeg", dialogTitle: t("share.button") });
      }
    } catch (error) {
      reportError(error, "share");
      retryAlert(t, t("share.failed"), () => share(job));
    } finally {
      running.current = false;
      setJob(null);
    }
  }, [job, share, t]);

  const card = job ? (
    <>
      <View pointerEvents="none" style={styles.behind} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <ShareCard
          ref={cardRef}
          kind={job.kind}
          section={job.section}
          number={job.number}
          theme={job.theme}
          tilesOpen={job.tilesOpen}
          storeUrl={env.appStoreUrl}
          onReady={() => void send()}
        />
      </View>
      {/* The capture draws the card itself, whatever covers it; the player sees only the wall. */}
      <View pointerEvents="none" style={styles.cover} />
    </>
  ) : null;

  return { share, busy: job !== null, card };
}

const styles = StyleSheet.create({
  // Inside the screen's bounds (a view off screen may capture blank) and under everything drawn after it.
  behind: { position: "absolute", top: 0, left: 0, width: CARD.width, height: CARD.height },
  cover: { ...StyleSheet.absoluteFill, backgroundColor: colors.background },
});
