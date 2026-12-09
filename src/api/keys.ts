export const queryKeys = {
  profile: (userId: string) => ["profile", userId] as const,
  journey: ["journey"] as const,
  sectionState: (sectionId: string) => ["section-state", sectionId] as const,
  sectionStates: ["section-state"] as const,
  nextPuzzle: (chapterId: string) => ["next-puzzle", chapterId] as const,
};
