import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { Card, CARD_EDGE } from "@/components/card";
import { withButtonSound } from "@/features/sound/button-sound";
import { colors, playFonts } from "@/theme";

const HEIGHT = 54;
const EDGE = 4;

type SegmentedSwitchProps<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

/** A dark track, the chosen option on a raised violet part (the leaderboard's period, the gallery's filter). */
export function SegmentedSwitch<T extends string>({ options, value, onChange }: SegmentedSwitchProps<T>) {
  return (
    <View role="tablist">
      <Card style={styles.track}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              role="tab"
              accessibilityState={{ selected }}
              onPress={withButtonSound(() => onChange(option.value))}
              style={[styles.option, selected && styles.selected]}
            >
              <AppText
                style={[styles.label, selected && styles.selectedLabel]}
                numberOfLines={1}
                adjustsFontSizeToFit
                maxFontSizeMultiplier={1.2}
              >
                {option.label}
              </AppText>
            </Pressable>
          );
        })}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    // The edge under the track is part of the switch's height.
    height: HEIGHT - CARD_EDGE,
    flexDirection: "row",
    gap: 0,
    padding: 4,
    borderRadius: HEIGHT / 2,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surfaceSunken,
  },
  option: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 6, borderRadius: HEIGHT / 2 },
  selected: { backgroundColor: colors.violet, borderBottomWidth: EDGE, borderBottomColor: colors.violetEdge },
  label: { fontFamily: playFonts.heading, fontSize: 20, color: colors.accent },
  selectedLabel: { color: colors.text },
});
