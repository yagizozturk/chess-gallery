import { useCallback } from "react";
import { useTranslation } from "react-i18next";

import { type BrushRules, brushesLeft, placeOfLevel, type TitlePlace } from "@/features/titles/title-rules";

/**
 * The names of the levels in the player's language: every tier has its own ("Journeyman", "Colorist",
 * "Restorer"), the stars go on from the last ("Immortal ★2"). And what is left to the next one, by its name.
 */
export function useTitleText() {
  const { t } = useTranslation();
  /** The title itself: the name of its first tier. */
  const name = useCallback((place: Pick<TitlePlace, "slug">) => t(`titles.names.${place.slug}.t1`), [t]);
  const full = useCallback(
    ({ slug, tier, stars }: Pick<TitlePlace, "slug" | "tier" | "stars">) =>
      t(`titles.names.${slug}.t${tier as 1 | 2 | 3}`) + (stars > 0 ? ` ★${stars}` : ""),
    [t],
  );
  const next = useCallback(
    (total: number, place: TitlePlace, rules: BrushRules) =>
      t("titles.toNext", { count: brushesLeft(total, place), title: full(placeOfLevel(place.level + 1, rules)) }),
    [t, full],
  );
  return { name, full, next };
}
