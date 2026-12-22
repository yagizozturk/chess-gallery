import { Image } from "expo-image";

import { fetchOfflinePack } from "@/api/offline";
import { imageCacheKey } from "@/api/signed-urls";
import type { Journey } from "@/api/types";
import { decorationUrl } from "@/features/map/decoration-url";
import { cacheLottie } from "@/features/offline/lottie-cache";
import type { OfflinePack } from "@/features/offline/types";

// Downloading the pack (specs/030-offline-play): get_offline_pack, then every picture offline play needs
// onto the device: each tile and the full image of the pack's paintings, and what the map already shows
// (open tiles, revealed paintings, gates, decorations, figures). Signed images go into expo-image's disk
// cache under the path without the token (imageCacheKey), the key every <Image> uses: an expired URL
// still opens from the cache. A picture that fails is left for the map to load later.

/** Downloads at a time. */
const PARALLEL = 4;

async function inTurns(tasks: (() => Promise<void>)[]): Promise<void> {
  let next = 0;
  const worker = async () => {
    while (next < tasks.length) {
      const task = tasks[next++]!;
      try {
        await task();
      } catch {
        // One picture less offline; the rest goes on.
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(PARALLEL, tasks.length) }, worker));
}

/** A signed image into the disk cache under its stable key, unless it is there already. */
async function cacheSignedImage(url: string): Promise<void> {
  const key = imageCacheKey(url);
  if (await Image.getCachePathAsync(key)) return;
  const image = await Image.loadAsync({ uri: url, cacheKey: key });
  if (!(await Image.getCachePathAsync(key))) await Image.writeToCacheAsync(image, key);
}

/** Every picture the map and the pack use, without repeats. */
export function packDownloads(pack: OfflinePack, journey: Journey | undefined) {
  const signed = new Set<string>();
  const images = new Set<string>();
  const lotties = new Set<string>();
  const byKey = new Map<string, string>();
  const addSigned = (url: string | null | undefined) => {
    if (!url) return;
    const key = imageCacheKey(url);
    if (!byKey.has(key)) {
      byKey.set(key, url);
      signed.add(url);
    }
  };
  const addPublic = (kind: "lottie" | "image", path: string) => (kind === "lottie" ? lotties : images).add(decorationUrl(path));

  for (const section of pack.sections) {
    for (const tile of section.tiles) addSigned(tile.url);
    addSigned(section.full_image_url);
  }
  for (const section of journey?.sections ?? []) {
    for (const tile of section.tiles) addSigned(tile.url);
    addSigned(section.painting.full_image_url);
    if (section.gate) addPublic(section.gate.kind, section.gate.path);
    for (const decoration of section.decorations) addPublic(decoration.kind, decoration.path);
  }
  for (const figure of [...(journey?.figures ?? []), ...(journey?.skies ?? [])]) addPublic(figure.kind, figure.path);

  return { signed: [...signed], images: [...images], lotties: [...lotties] };
}

/** Gets a pack and its pictures. Resolves with the pack once the downloads are done (or given up). */
export async function downloadPack(journey: Journey | undefined): Promise<OfflinePack> {
  const pack = await fetchOfflinePack();
  const { signed, images, lotties } = packDownloads(pack, journey);
  await inTurns([
    ...signed.map((url) => () => cacheSignedImage(url)),
    ...images.map((url) => async () => void (await Image.prefetch(url, { cachePolicy: "disk" }))),
    ...lotties.map((url) => () => cacheLottie(url)),
  ]);
  return pack;
}
