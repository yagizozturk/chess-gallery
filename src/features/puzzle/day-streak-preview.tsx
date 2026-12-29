import { Modal } from "react-native";

import type { DayStreak } from "@/api/types";
import { DayStreakScreen } from "@/features/puzzle/day-streak";

type DayStreakPreviewProps = {
  visible: boolean;
  /** The player's streak and week (useDayStreak). */
  streak: DayStreak;
  onClose: () => void;
};

/**
 * The day streak screen outside a solve, to look at it again: the real screen only comes once a day. It
 * plays as after the day's first solve, with the player's own week; before today's solve the count stands
 * still and today is empty. Opened by a tap on Profile's day streak.
 */
export function DayStreakPreview({ visible, streak, onClose }: DayStreakPreviewProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <DayStreakScreen visible streak={streak} onContinue={onClose} />
    </Modal>
  );
}
