import { useCallback } from "react";
import { useTranslation } from "react-i18next";

import { type BrushRules, brushesLeft, placeOfLevel, type TitlePlace } from "@/features/titles/title-rules";

const TIERS = ["I", "II", "III"];

/** A title in the player's language: "Apprentice II", "Legend ★2", and what is left to the next level, by its name. */
export function useTitleText() {
  const { t } = useTranslation();
  const name = useCallback((place: Pick<TitlePlace, "slug">) => t(`titles.names.${place.slug}`), [t]);
  const full = useCallback(
    (place: Pick<TitlePlace, "slug" | "tier" | "stars">) => `${name(place)} ${place.stars > 0 ? `★${place.stars}` : (TIERS[place.tier - 1] ?? "")}`.trim(),
    [name],
  );
  const next = useCallback(
    (total: number, place: TitlePlace, rules: BrushRules) =>
      t("titles.toNext", { count: brushesLeft(total, place), title: full(placeOfLevel(place.level + 1, rules)) }),
    [t, full],
  );
  return { name, full, next };
}
