import { StyleSheet, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { mapColors } from "@/theme";

/**
 * Warm parchment floor behind the maps: base colour plus a few faint stains and pen strokes.
 * Placeholder art: replace with an illustrated, tileable image (e.g. <Image source={parchment} contentFit="cover" />).
 */
export function ParchmentBackground() {
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: mapColors.parchment }]} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice">
        <Circle cx="60" cy="120" r="90" fill={mapColors.parchmentShade} opacity={0.35} />
        <Circle cx="350" cy="380" r="120" fill={mapColors.parchmentShade} opacity={0.3} />
        <Circle cx="90" cy="640" r="110" fill={mapColors.parchmentStain} opacity={0.18} />
        <Circle cx="330" cy="740" r="60" fill={mapColors.parchmentStain} opacity={0.2} />
        <Path d="M20 40 Q120 30 200 46 T380 36" stroke={mapColors.inkFaint} strokeWidth={1} fill="none" />
        <Path d="M24 770 Q140 760 230 776 T382 764" stroke={mapColors.inkFaint} strokeWidth={1} fill="none" />
      </Svg>
    </View>
  );
}
