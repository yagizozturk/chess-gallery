// The shape of the paint tube (specs/035-title-bar), in points from its top left corner: a stem with a round
// top standing on a bowl. The level's threshold is where the stem leaves the bowl, the next one is the
// top: the bowl is always full of paint. The functions the paint calls every frame are worklets.

export type TubeShape = {
  width: number;
  height: number;
  /** The bowl's middle and radius (outside). */
  bowlX: number;
  bowlY: number;
  bowlRadius: number;
  /** The cream frame, and the dark inside of the tube. */
  outer: string;
  inner: string;
  /** Where the paint's surface stands, empty and full. */
  emptyY: number;
  fullY: number;
  /** The inside of the stem. */
  innerWidth: number;
};

const MIN_BOWL = 42;
const MAX_BOWL = 54;

function outline(x: number, top: number, half: number, bowlY: number, radius: number): string {
  // Where the stem meets the bowl.
  const neck = bowlY - Math.sqrt(radius * radius - half * half);
  return `M${x - half} ${neck}V${top + half}A${half} ${half} 0 0 1 ${x + half} ${top + half}V${neck}A${radius} ${radius} 0 1 1 ${x - half} ${neck}Z`;
}

export function tubeShape(height: number, frame = 6): TubeShape {
  const bowlRadius = Math.round(Math.min(MAX_BOWL, Math.max(MIN_BOWL, height * 0.17)));
  const half = Math.round(bowlRadius * 0.62);
  const bowlY = height - bowlRadius;
  const innerHalf = half - frame;
  const innerRadius = bowlRadius - frame;
  return {
    width: bowlRadius * 2,
    height,
    bowlX: bowlRadius,
    bowlY,
    bowlRadius,
    outer: outline(bowlRadius, 0, half, bowlY, bowlRadius),
    inner: outline(bowlRadius, frame, innerHalf, bowlY, innerRadius),
    emptyY: bowlY - Math.sqrt(innerRadius * innerRadius - innerHalf * innerHalf),
    fullY: frame,
    innerWidth: innerHalf * 2,
  };
}

const POINTS = 14;

/** The paint up to `fill` (0 to 1), its surface a wave `wave` points high. The tube's inside clips it. */
export function paintPath(shape: TubeShape, fill: number, phase: number, wave: number): string {
  "worklet";
  // Full means full: the wave goes over the top rather than leaving gaps under it.
  const y = shape.emptyY + (shape.fullY - wave - shape.emptyY) * fill;
  const left = shape.bowlX - shape.innerWidth / 2;
  let path = `M0 ${shape.height}V${y}`;
  for (let i = 0; i <= POINTS; i++) {
    const x = left + (shape.innerWidth * i) / POINTS;
    const swell = Math.sin((i / POINTS) * Math.PI * 2.2 + phase) * wave;
    path += `L${x.toFixed(1)} ${(y + swell).toFixed(2)}`;
  }
  return `${path}L${shape.width} ${y}V${shape.height}Z`;
}
