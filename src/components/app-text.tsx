import { StyleSheet, Text, type TextProps } from "react-native";

import { fittingLineHeight } from "@/components/line-height";
import { typography } from "@/theme";

export type TextVariant = keyof typeof typography;

export function AppText({ variant = "body", style, ...props }: TextProps & { variant?: TextVariant }) {
  const lineHeight = fittingLineHeight(typography[variant], StyleSheet.flatten(style));
  return <Text {...props} style={[typography[variant], style, lineHeight ? { lineHeight } : null]} />;
}
