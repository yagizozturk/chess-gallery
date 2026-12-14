import type { ImageSource } from "expo-image";

import type { StartLevel } from "@/api/types";

/** A player's avatar: the piece of the start level they chose, as on the onboarding level cards. */
const AVATARS: Record<StartLevel, ImageSource> = {
  beginner: require("../../../assets/leaderboard/leader-pawn.png"),
  easy: require("../../../assets/leaderboard/leader-knight.png"),
  medium: require("../../../assets/leaderboard/leader-bishop.png"),
  hard: require("../../../assets/leaderboard/leader-rook.png"),
  expert: require("../../../assets/leaderboard/leader-crown.png"),
};

export function avatarFor(level: StartLevel | null): ImageSource {
  return AVATARS[level ?? "beginner"];
}

/** Share of the avatar image the purple disc fills; the rest is transparent margin. */
export const AVATAR_DISC = 0.73;
