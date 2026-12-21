import { Modal } from "react-native";

import { DayStreakScreen } from "@/features/puzzle/day-streak";
import { istanbulWeekday, previewDayStreak } from "@/features/puzzle/day-streak-week";

type DayStreakPreviewProps = {
  visible: boolean;
  /** The player's day streak now. */
  count: number;
  onClose: () => void;
};

/**
 * The day streak screen outside a solve, to look at it again: the real screen only comes once a day.
 * It plays as after the day's first solve (the knight comes in, the count ticks up to `count`, today's
 * flame lights); the week is made up from the count. Opened by a long press on Profile's day streak.
 */
export function DayStreakPreview({ visible, count, onClose }: DayStreakPreviewProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <DayStreakScreen visible streak={previewDayStreak(count, istanbulWeekday(new Date()))} onContinue={onClose} />
    </Modal>
  );
}
