import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Chunky } from "@/components/chunky";
import { PlayText, shout } from "@/features/onboarding/ui/play-text";
import { colors, playColors } from "@/theme";

type PlayButtonProps = {
  title: string;
  onPress: () => void;
  icon?: React.ReactNode;
  disabled?: boolean;
  loading?: boolean;
};

/** The main button of an onboarding screen: wide, in capitals, yellow on a deep orange edge. */
export function PlayButton({ title, onPress, icon, disabled, loading }: PlayButtonProps) {
  const { i18n } = useTranslation();
  const inactive = disabled || loading;
  const greyed = !!disabled && !loading;
  return (
    <Chunky
      color={greyed ? colors.disabled : playColors.button}
      edgeColor={greyed ? colors.disabledEdge : playColors.buttonEdge}
      depth={7}
      radius={20}
      disabled={inactive}
      onPress={onPress}
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      faceStyle={styles.face}
    >
      {loading ? (
        <ActivityIndicator color={playColors.onButton} />
      ) : (
        <View style={styles.content}>
          <PlayText variant="button" style={{ color: greyed ? colors.disabledText : playColors.onButton }}>
            {shout(title, i18n.language)}
          </PlayText>
          {icon}
        </View>
      )}
    </Chunky>
  );
}

const styles = StyleSheet.create({
  face: { minHeight: 62, paddingHorizontal: 24, alignItems: "center", justifyContent: "center" },
  content: { flexDirection: "row", alignItems: "center", gap: 10 },
});
