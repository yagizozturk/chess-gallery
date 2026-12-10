type TextSize = { fontSize?: number | undefined; lineHeight?: number | undefined };

/**
 * Line height for a text that changes its variant's font size. A style that only sets a bigger
 * fontSize keeps the variant's line height, and iOS then cuts the top off the glyphs. Grows the line
 * when it has to; never shrinks it. Undefined: leave the style as it is.
 */
export function fittingLineHeight(variant: TextSize, style: TextSize | null | undefined): number | undefined {
  if (!style?.fontSize || style.lineHeight || !variant.lineHeight) return undefined;
  const needed = Math.ceil(style.fontSize * 1.2);
  return needed > variant.lineHeight ? needed : undefined;
}
