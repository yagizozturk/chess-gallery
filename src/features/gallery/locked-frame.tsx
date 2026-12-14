import { Image, type ImageSource } from "expo-image";
import { View } from "react-native";

const LOCKED: ImageSource = require("../../../assets/map/locked-frame.png");

// assets/map/locked-frame.png is 500 × 385 with a transparent margin; its frame spans x 19–480, y 17–369.
const IMAGE = { width: 500, height: 385 };
const FRAME_BOX = { left: 19, top: 17, width: 462, height: 353 };

/** Width / height of a framed painting on the gallery wall: the locked picture's frame. */
export const FRAMED_ASPECT = FRAME_BOX.width / FRAME_BOX.height;

/** A locked painting: the curtain and lock in their cream frame, the frame exactly `width` wide. */
export function LockedFrame({ width }: { width: number }) {
  const scale = width / FRAME_BOX.width;
  return (
    <View style={{ width, height: width / FRAMED_ASPECT }} accessible={false}>
      <Image
        source={LOCKED}
        style={{
          position: "absolute",
          left: -FRAME_BOX.left * scale,
          top: -FRAME_BOX.top * scale,
          width: IMAGE.width * scale,
          height: IMAGE.height * scale,
        }}
        contentFit="fill"
      />
    </View>
  );
}
