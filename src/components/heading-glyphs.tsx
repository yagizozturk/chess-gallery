import { Text } from "react-native";

import { playFonts } from "@/theme";

/** Turkish letters the heading font (Lilita One) does not have; the system's thin ones would stand in. */
const MISSING = /([İŞşĞğ])/;

/** A heading's text with those letters from the app's other bold font. Goes inside a heading's AppText. */
export function HeadingGlyphs({ children }: { children: string }) {
  if (!MISSING.test(children)) return children;
  return children.split(MISSING).map((part, index) =>
    // Size and colour come from the heading around it.
    index % 2 === 1 ? (
      <Text key={index} style={{ fontFamily: playFonts.display }}>
        {part}
      </Text>
    ) : (
      part
    ),
  );
}
