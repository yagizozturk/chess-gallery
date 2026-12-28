import type { BrushRules } from "@/features/titles/title-rules";

/** The rules as the migration writes them (app_config.brush_rules). */
export const RULES: BrushRules = {
  titles: [
    { slug: "visitor", thresholds: [0, 20, 60], loss_factor: 0.3 },
    { slug: "apprentice", thresholds: [120, 200, 300], loss_factor: 0.4 },
    { slug: "journeyman", thresholds: [450, 650, 900], loss_factor: 0.5 },
    { slug: "painter", thresholds: [1200, 1600, 2100], loss_factor: 0.6 },
    { slug: "master", thresholds: [2700, 3500, 4500], loss_factor: 0.7 },
    { slug: "maestro", thresholds: [5800, 7500, 9500], loss_factor: 0.8 },
    { slug: "legend", thresholds: [12000, 15000, 19000], loss_factor: 1 },
  ],
  star_step: 3000,
  loss_base: 10,
  hint_factors: [1, 0.5, 0],
};
