import { Text, type TextProps } from "react-native";

import { typography } from "@/theme";

export type TextVariant = keyof typeof typography;

export function AppText({ variant = "body", style, ...props }: TextProps & { variant?: TextVariant }) {
  return <Text {...props} style={[typography[variant], style]} />;
}
