import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import type { EffectLayerProps } from "@/features/puzzle/board/effects/layout";
import { CaptureBurst } from "@/features/puzzle/board/effects/parts/capture-burst";
import { CheckBeams, CheckPulse } from "@/features/puzzle/board/effects/parts/check-effects";
import { FloatingTexts } from "@/features/puzzle/board/effects/parts/floating-text";
import { LandGlow, LightColumn, MoveTrail } from "@/features/puzzle/board/effects/parts/move-effects";
import { MoveMarks } from "@/features/puzzle/board/effects/parts/move-marks";
import { ResignScene } from "@/features/puzzle/board/effects/parts/resign-scene";
import { KnightArrows, PinMarks, ThreatSquares } from "@/features/puzzle/board/effects/parts/tactic-marks";

// =================================================================================================
// The two effect layers the board leaves room for (specs/019-board-effects): under the pieces (the
// trail, the glow of a square, a threatened square, the king's red pulse) and over them (the light
// column, pins and the knight's L, a capture's burst, the check's beams and badge, the marks on a move,
// the white flag, rising texts). Never touched, and hidden from screen readers: the screen's own status
// line already says what happened.
// =================================================================================================

function Layer({ children }: { children: ReactNode }) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {children}
    </View>
  );
}

export function BoardUnderEffects(props: EffectLayerProps) {
  return (
    <Layer>
      <LandGlow {...props} />
      <ThreatSquares {...props} />
      <CheckPulse {...props} />
      <MoveTrail {...props} />
    </Layer>
  );
}

export function BoardOverEffects(props: EffectLayerProps) {
  return (
    <Layer>
      <LightColumn {...props} />
      <PinMarks {...props} />
      <KnightArrows {...props} />
      <CaptureBurst {...props} />
      <CheckBeams {...props} />
      <MoveMarks {...props} />
      <ResignScene {...props} />
      <FloatingTexts {...props} />
    </Layer>
  );
}
