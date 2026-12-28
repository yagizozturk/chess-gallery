import { useCallback } from "react";
import { useTranslation } from "react-i18next";

import { brushesLeft, type TitlePlace } from "@/features/titles/title-rules";

const TIERS = ["I", "II", "III"];

/** A title in the player's language: "Apprentice II", "Legend ★2", and what is left to the next level. */
export function useTitleText() {
  const { t } = useTranslation();
  const name = useCallback((place: Pick<TitlePlace, "slug">) => t(`titles.names.${place.slug}`), [t]);
  const full = useCallback(
    (place: Pick<TitlePlace, "slug" | "tier" | "stars">) => `${name(place)} ${place.stars > 0 ? `★${place.stars}` : (TIERS[place.tier - 1] ?? "")}`.trim(),
    [name],
  );
  const next = useCallback(
    (total: number, place: TitlePlace) => {
      const count = brushesLeft(total, place);
      // After the last tier the next level is a star.
      return place.stars > 0 || (place.slug === "legend" && place.tier === 3) ? t("titles.toNextStar", { count }) : t("titles.toNextTier", { count });
    },
    [t],
  );
  return { name, full, next };
}
