import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { PlayText, shout } from "@/features/onboarding/ui/play-text";
import { colors, playColors } from "@/theme";

const DEPTH = 12;
const RADIUS = 30;

type PlayCardProps = {
  children: ReactNode;
  /** Coral tab on top of the card. */
  ribbon?: string;
  /** Icon in the teal tag that hangs under the ribbon. */
  badge?: ReactNode;
};

/** The dark card of an onboarding screen, with a ribbon and a hanging badge, on a hard shadow. */
export function PlayCard({ children, ribbon, badge }: PlayCardProps) {
  const { i18n } = useTranslation();
  return (
    <Animated.View entering={FadeInDown.springify().damping(15)} style={styles.root}>
      {ribbon ? (
        <View style={styles.ribbon}>
          <PlayText variant="button" style={styles.ribbonText}>
            {shout(ribbon, i18n.language)}
          </PlayText>
        </View>
      ) : null}
      <View style={styles.card}>
        <View style={styles.shadow} />
        <View style={styles.face}>
          {badge ? <View style={styles.badge}>{badge}</View> : null}
          <View style={styles.body}>{children}</View>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: "center" },
  ribbon: {
    zIndex: 1,
    backgroundColor: playColors.coral,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 26,
    paddingTop: 10,
    paddingBottom: 6,
    minWidth: 170,
    alignItems: "center",
  },
  ribbonText: { fontSize: 22 },
  card: { alignSelf: "stretch", paddingBottom: DEPTH },
  shadow: { ...StyleSheet.absoluteFill, top: DEPTH, borderRadius: RADIUS, backgroundColor: playColors.shadow },
  face: { backgroundColor: playColors.card, borderRadius: RADIUS, borderWidth: 1.5, borderColor: colors.border, paddingBottom: 26 },
  badge: {
    alignSelf: "center",
    width: 84,
    height: 84,
    backgroundColor: playColors.teal,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { paddingHorizontal: 22, paddingTop: 18, gap: 14 },
});
