// Titles (specs/035-title-bar): the player's brushes fill a title, seven titles of three tiers, then a star
// every few thousand brushes. The numbers come from the server (get_journey's brush_rules, one row of
// app_config); these functions only read them, the same way private.title_level and brush_loss do. The
// server alone decides what a puzzle earns or takes. Plain functions, so the tests read them.

export type TitleSlug = "visitor" | "apprentice" | "journeyman" | "painter" | "master" | "maestro" | "legend";

export type BrushRules = {
  titles: { slug: TitleSlug; /** Where its three tiers begin. */ thresholds: number[]; loss_factor: number }[];
  /** Brushes per star after the last tier. */
  star_step: number;
  loss_base: number;
  /** The share of the brushes a solve keeps after 0, 1, 2 hints. */
  hint_factors: number[];
};

/** Where a brush total stands. */
export type TitlePlace = {
  /** 1 to 21 the tiers in order, then one more per star. */
  level: number;
  /** Place of the title among the seven, from 0. */
  title: number;
  slug: TitleSlug;
  /** 1 to 3. */
  tier: number;
  /** 0 until the last tier is passed. */
  stars: number;
  /** The level's threshold, and the next one's. */
  from: number;
  to: number;
};

function steps(rules: BrushRules) {
  return rules.titles.flatMap((title, index) => title.thresholds.map((from, tier) => ({ title: index, slug: title.slug, tier: tier + 1, from })));
}

/** The place of a level number (the leaderboard says only that). */
export function placeOfLevel(level: number, rules: BrushRules): TitlePlace {
  const all = steps(rules);
  const index = Math.min(Math.max(1, level), all.length) - 1;
  const step = all[index]!;
  const stars = Math.max(0, level - all.length);
  const from = step.from + stars * rules.star_step;
  const next = all[index + 1];
  return { ...step, level: index + 1 + stars, stars, from, to: next ? next.from : from + rules.star_step };
}

export function placeAt(total: number, rules: BrushRules): TitlePlace {
  const all = steps(rules);
  const reached = Math.max(1, all.filter((step) => step.from <= total).length);
  const last = all[all.length - 1]!;
  const stars = reached === all.length ? Math.max(0, Math.floor((total - last.from) / rules.star_step)) : 0;
  return placeOfLevel(reached + stars, rules);
}

/** How full the tube is: 0 on the level's threshold, 1 on the next one's. */
export function fillAt(total: number, place: TitlePlace): number {
  return Math.min(1, Math.max(0, (total - place.from) / (place.to - place.from)));
}

/** Brushes to the next level. */
export const brushesLeft = (total: number, place: TitlePlace): number => Math.max(0, place.to - total);

/**
 * What a lost puzzle takes, worked out in the app for one use only: the "give up?" question offline, where
 * the server cannot say. Same formula as private.brush_loss, from ratings and a total that may be a little old.
 */
export function estimateLoss(total: number, playerRating: number, puzzleRating: number, rules: BrushRules): number {
  const place = placeAt(total, rules);
  const difficulty = Math.min(1.5, Math.max(0.5, 1 + (playerRating - puzzleRating) / 400));
  // A hair above, so 12.5 kept as 12.499999 still rounds up like the server's numeric.
  const loss = Math.round(rules.loss_base * difficulty * rules.titles[place.title]!.loss_factor + 1e-9);
  return Math.min(loss, Math.max(0, total - place.from));
}

/** What the next hint leaves of the brushes, or null when there is no figure to show. */
export function hintFactor(hintsTaken: number, rules: BrushRules | undefined): number | null {
  return rules?.hint_factors[hintsTaken + 1] ?? null;
}

/** One stretch of the paint in the tube, within one level. */
export type FillLeg = { level: number; from: number; to: number };

/** From one total to another: a leg per level passed (the tube fills up, empties, goes on in the next). */
export function fillLegs(before: number, after: number, rules: BrushRules): FillLeg[] {
  const start = placeAt(before, rules);
  const end = placeAt(after, rules);
  if (end.level <= start.level) return [{ level: end.level, from: fillAt(before, end), to: fillAt(after, end) }];
  const legs: FillLeg[] = [{ level: start.level, from: fillAt(before, start), to: 1 }];
  for (let level = start.level + 1; level < end.level; level++) legs.push({ level, from: 0, to: 1 });
  legs.push({ level: end.level, from: 0, to: fillAt(after, end) });
  return legs;
}

/** One step of the road: a title still far off or long passed, or one level around the player. */
export type RoadStep = { place: TitlePlace; /** One of the levels around the player, not a whole title by its first. */ exact: boolean; state: "passed" | "current" | "ahead" };

/**
 * The whole road, the end on top like the map: the player's own title as its three levels, every other title
 * as one row where it begins. From the last tier on, the three are the level before, the player's and the next
 * star, so there is always something ahead. Always nine rows.
 */
export function titleRoad(place: TitlePlace, rules: BrushRules): RoadStep[] {
  const step = (level: number, exact: boolean): RoadStep => ({
    place: placeOfLevel(level, rules),
    exact,
    state: level === place.level ? "current" : level < place.level ? "passed" : "ahead",
  });
  const tiers = steps(rules).length;
  const road: RoadStep[] = [];
  let first = 1;
  rules.titles.forEach((title, index) => {
    if (index !== place.title) road.push(step(first, false));
    else if (place.level >= tiers) road.push(...[-1, 0, 1].map((by) => step(place.level + by, true)));
    else road.push(...title.thresholds.map((_, tier) => step(first + tier, true)));
    first += title.thresholds.length;
  });
  return road.reverse();
}

/** The row a level stands on, from the top: its own, or that of the last step before it. */
export function roadRowOf(level: number, road: RoadStep[]): number {
  const index = road.findIndex((step) => step.place.level <= level);
  return index === -1 ? road.length - 1 : index;
}
