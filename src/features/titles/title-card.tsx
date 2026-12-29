import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { Card } from "@/components/card";
import { withButtonSound } from "@/features/sound/button-sound";
import { TitleBar } from "@/features/titles/title-bar";
import { TitleRoad } from "@/features/titles/title-road";
import { type BrushRules, placeAt } from "@/features/titles/title-rules";
import { colors, spacing } from "@/theme";

const ROW = 40;

/** On the profile (specs/035-title-bar): the title bar; a tap opens the whole road of the titles under it. */
export function TitleCard({ total, rules }: { total: number; rules: BrushRules }) {
  const { t } = useTranslation();
  const place = useMemo(() => placeAt(total, rules), [total, rules]);
  const [open, setOpen] = useState(false);
  return (
    <Card style={styles.card}>
      <Pressable
        onPress={withButtonSound(() => setOpen(!open))}
        style={({ pressed }) => [styles.head, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityHint={t(open ? "titles.hideRoad" : "titles.showRoad")}
      >
        <View style={styles.heading}>
          <AppText variant="label">{t("titles.heading")}</AppText>
          <SymbolView
            name={open ? { ios: "chevron.up", android: "keyboard_arrow_up" } : { ios: "chevron.down", android: "keyboard_arrow_down" }}
            size={18}
            weight="bold"
            tintColor={colors.accent}
          />
        </View>
        <TitleBar total={total} rules={rules} />
      </Pressable>
      {open ? <TitleRoad place={place} rules={rules} rowHeight={ROW} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.lg },
  head: { gap: spacing.md },
  heading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  pressed: { opacity: 0.7 },
});
