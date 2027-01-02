import { useBrushCount } from "@/features/map/brush-drop";
import { TopBar } from "@/features/map/top-bar";

type CountingTopBarProps = { coins: number; cleanStreak: number; pending: boolean; userId: string | null; /** The map is the screen in front. */ inFront: boolean };

/** The map's bar, its brushes counting down after a puzzle given up. On its own, so the map is not drawn again with every number. */
export function CountingTopBar({ coins, userId, inFront, ...bar }: CountingTopBarProps) {
  return <TopBar {...bar} coins={useBrushCount(coins, userId, inFront)} />;
}
