import type { Square } from "chess.js";

const FILES = "abcdefgh";

/** The squares of a straight or diagonal move, both ends included, in its order: where the bishop's paint goes. */
export function squaresBetween(from: Square, to: Square): Square[] {
  const [file, toFile] = [FILES.indexOf(from.charAt(0)), FILES.indexOf(to.charAt(0))];
  const [rank, toRank] = [Number(from.charAt(1)), Number(to.charAt(1))];
  const steps = Math.max(Math.abs(toFile - file), Math.abs(toRank - rank));
  return Array.from({ length: steps + 1 }, (_, step) => `${FILES[file + Math.sign(toFile - file) * step]}${rank + Math.sign(toRank - rank) * step}` as Square);
}
