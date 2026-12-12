import { StyleSheet, Text, type TextProps } from "react-native";

import { playColors, playFonts } from "@/theme";

const variants = StyleSheet.create({
  shout: { fontFamily: playFonts.heading, fontSize: 46, lineHeight: 54, color: playColors.coral, textAlign: "center" },
  title: { fontFamily: playFonts.heading, fontSize: 28, lineHeight: 34, color: playColors.ink, textAlign: "center" },
  heading: { fontFamily: playFonts.heading, fontSize: 21, lineHeight: 26, color: playColors.ink },
  body: { fontFamily: playFonts.body, fontSize: 17, lineHeight: 23, color: playColors.ink },
  caption: { fontFamily: playFonts.body, fontSize: 15, lineHeight: 20, color: playColors.inkSoft },
  button: { fontFamily: playFonts.heading, fontSize: 23, lineHeight: 28, color: playColors.onColor },
});

export type PlayTextVariant = keyof typeof variants;

export function PlayText({ variant = "body", style, ...props }: TextProps & { variant?: PlayTextVariant }) {
  return <Text {...props} style={[variants[variant], style]} />;
}

/**
 * Capitals for buttons and ribbons. Turkish keeps its dotted İ: a plain toUpperCase turns "i" into "I".
 */
export function shout(text: string, language: string): string {
  return language.startsWith("tr") ? text.replace(/i/g, "İ").toUpperCase() : text.toUpperCase();
}
