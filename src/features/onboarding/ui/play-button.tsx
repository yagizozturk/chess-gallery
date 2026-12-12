import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useTranslation } from "react-i18next";

import { Chunky } from "@/features/onboarding/ui/chunky";
import { PlayText, shout } from "@/features/onboarding/ui/play-text";
import { playColors } from "@/theme";

type PlayButtonProps = {
  title: string;
  onPress: () => void;
  color?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  loading?: boolean;
};

/** The main button of an onboarding screen: wide, in capitals, on a hard shadow. */
export function PlayButton({ title, onPress, color = playColors.teal, icon, disabled, loading }: PlayButtonProps) {
  const { i18n } = useTranslation();
  const inactive = disabled || loading;
  return (
    <Chunky
      color={inactive && !loading ? playColors.disabled : color}
      depth={7}
      radius={20}
      disabled={inactive}
      onPress={onPress}
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      faceStyle={styles.face}
    >
      {loading ? (
        <ActivityIndicator color={playColors.onColor} />
      ) : (
        <View style={styles.content}>
          <PlayText variant="button">{shout(title, i18n.language)}</PlayText>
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
