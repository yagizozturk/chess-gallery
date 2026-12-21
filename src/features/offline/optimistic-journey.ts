import type { Journey, JourneySection } from "@/api/types";
import type { OfflinePack, QueuedAttempt } from "@/features/offline/types";

// The map while offline solves wait for the sync (specs/030-offline-play): each one in the queue shows as
// on the server after the sync: the step done, its tile open (its image from the pack, served from the
// cache), the painting whole once every tile is, the next painting open. Its name stays hidden: the
// pack has none, the sync brings it. Brushes and the streak wait for the sync (a badge on the map).
// A solve the server already has (synced, not yet out of the queue) changes nothing.

/** A painting is finished when every tile is open or it was guessed. */
const finished = (section: JourneySection) => section.guessed_correctly || section.tiles_open >= section.total_tiles;

export function applyOfflineProgress(journey: Journey, pack: OfflinePack | null, queue: QueuedAttempt[]): Journey {
  const solves = queue.filter((attempt) => attempt.status === "completed");
  if (solves.length === 0) return journey;

  const packSections = new Map((pack?.sections ?? []).map((section) => [section.section_id, section]));
  const sections = journey.sections.map((section) => ({
    ...section,
    chapters: section.chapters.map((chapter) => ({ ...chapter })),
    tiles: [...section.tiles],
    painting: { ...section.painting },
  }));
  const byId = new Map(sections.map((section) => [section.section_id, section]));
  let changed = false;

  for (const solve of solves) {
    const section = byId.get(solve.sectionId);
    const chapter = section?.chapters.find((c) => c.chapter_id === solve.chapterId);
    if (!section || !chapter || chapter.completed) continue;
    changed = true;
    chapter.completed = true;
    section.tiles_open += 1;
    if (!section.tiles.some((tile) => tile.tile_index === solve.tileIndex)) {
      const url = packSections.get(section.section_id)?.tiles.find((tile) => tile.tile_index === solve.tileIndex)?.url ?? null;
      section.tiles.push({ tile_index: solve.tileIndex, url });
    }
    if (section.tiles_open >= section.total_tiles) {
      section.revealed = true;
      section.painting.full_image_url ??= packSections.get(section.section_id)?.full_image_url ?? null;
    }
  }
  if (!changed) return journey;

  // In map order: a painting opens once every one before it is finished.
  let open = true;
  for (const section of sections) {
    if (open && section.status === "locked") section.status = "active";
    if (section.status !== "locked") {
      if (finished(section)) section.status = "completed";
      section.next_chapter_id = section.chapters.find((chapter) => !chapter.completed)?.chapter_id ?? null;
      section.can_guess = !section.guessed_correctly && section.tiles_open >= 1 && section.tiles_open < section.total_tiles;
    }
    open = open && section.status !== "locked" && finished(section);
  }

  const playing = sections.find((section) => section.status !== "locked" && !finished(section));
  const lastDone = [...sections].reverse().find((section) => section.status === "completed");
  return {
    ...journey,
    sections,
    focus_section_id: playing?.section_id ?? lastDone?.section_id ?? journey.focus_section_id,
  };
}
