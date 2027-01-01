import type { ImageProps } from "expo-image";

import { imageCacheKey } from "@/api/signed-urls";
import { BASICS_IMAGES } from "@/features/basics/painting";

/**
 * A painting's picture for <Image>: a signed URL, cached under its path, or a picture that came with the
 * app ("bundle:…", the painting of "Learn the Basics").
 */
export function imageSource(url: string): NonNullable<ImageProps["source"]> {
  return BASICS_IMAGES[url] ?? { uri: url, cacheKey: imageCacheKey(url) };
}
