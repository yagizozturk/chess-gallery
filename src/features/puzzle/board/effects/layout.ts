import type { Square } from "chess.js";
import { useEffect, useLayoutEffect, useRef } from "react";

import type { BoardEvent, BoardEvents } from "@/features/puzzle/board/effects/events";
import { type Orientation, squareToCell } from "@/features/puzzle/board/geometry";

// Shared by the effect parts: where squares are, how to lay a bar between two points, how to listen.

/** What every effect layer on the board gets. */
export type EffectLayerProps = { events: BoardEvents; squareSize: number; orientation: Orientation };

export type Point = { x: number; y: number };

/** Centre of a square on the board as drawn, in points from its top left corner (JS thread). */
export function squareCenter(square: Square, squareSize: number, orientation: Orientation): Point {
  const { column, row } = squareToCell(square, orientation);
  return { x: (column + 0.5) * squareSize, y: (row + 0.5) * squareSize };
}

/**
 * Transform for a bar drawn at its parent's top left corner, `length` long and `thickness` thick, so
 * that it starts at (x1, y1), points to (x2, y2) and shows `part` (0..1) of its length. Transforms only:
 * the bar never changes its layout, so it moves without a layout pass.
 */
export function barTransform(x1: number, y1: number, x2: number, y2: number, length: number, thickness: number, part: number) {
  "worklet";
  const shown = Math.max(part, 0.001);
  return [
    { translateX: x1 - length / 2 },
    { translateY: y1 - thickness / 2 },
    { rotate: `${Math.atan2(y2 - y1, x2 - x1)}rad` },
    { translateX: (length * shown) / 2 },
    { scaleX: shown },
  ];
}

/** Where a knight's L turns: two squares one way, then one across. */
export function knightCorner(from: Point, target: Point): Point {
  return Math.abs(target.x - from.x) > Math.abs(target.y - from.y) ? { x: target.x, y: from.y } : { x: from.x, y: target.y };
}

/**
 * An arrow through these points, as SVG paths: the line, and the head at its end. `inset`: how far from the
 * first point it starts, and how far before the last its tip is; `head`: the head's length. All in points.
 */
export function arrowPath(points: readonly Point[], { inset, tipInset, head }: { inset: number; tipInset: number; head: number }): { line: string; head: string; length: number } {
  const toward = (from: Point, toPoint: Point, by: number): Point => {
    const length = Math.hypot(toPoint.x - from.x, toPoint.y - from.y) || 1;
    return { x: from.x + ((toPoint.x - from.x) / length) * by, y: from.y + ((toPoint.y - from.y) / length) * by };
  };
  const last = points[points.length - 1]!;
  const beforeLast = points[points.length - 2]!;
  const tip = toward(last, beforeLast, tipInset);
  const back = toward(tip, beforeLast, head);
  // The head's two wings, square to the last leg. The line ends inside the head, not at its tip.
  const nx = (tip.y - back.y) / head;
  const ny = -(tip.x - back.x) / head;
  const wing = head * 0.75;
  const line = [toward(points[0]!, points[1]!, inset), ...points.slice(1, -1), toward(tip, beforeLast, head * 0.6)];
  return {
    line: line.map(({ x, y }, index) => `${index === 0 ? "M" : "L"} ${x} ${y}`).join(" "),
    head: `M ${tip.x} ${tip.y} L ${back.x + nx * wing} ${back.y + ny * wing} L ${back.x - nx * wing} ${back.y - ny * wing} Z`,
    length: line.slice(1).reduce((sum, { x, y }, index) => sum + Math.hypot(x - line[index]!.x, y - line[index]!.y), 0),
  };
}

export function clamp01(value: number): number {
  "worklet";
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

export function easeOutCubic(t: number): number {
  "worklet";
  const rest = 1 - clamp01(t);
  return 1 - rest * rest * rest;
}

/** The pieces' slide (piece-view.tsx: Easing.inOut(Easing.quad)), so a trail keeps up with its piece. */
export function slideEase(t: number): number {
  "worklet";
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - ((2 - 2 * x) * (2 - 2 * x)) / 2;
}

/** Rises from 0 to 1 by `rise`, holds, falls back to 0 from `fall` to the end (p in 0..1). */
export function envelope(p: number, rise: number, fall: number): number {
  "worklet";
  if (p <= 0 || p >= 1) return 0;
  if (p < rise) return p / rise;
  if (p > fall) return (1 - p) / (1 - fall);
  return 1;
}

/** A stable pseudo-random number in [0, 1) for a particle, so every burst looks alike and costs nothing. */
export function hash01(index: number, salt: number): number {
  const value = Math.sin((index + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

/**
 * Calls the latest `handler` with every moment of the stream, without subscribing again on each render.
 * No stream (the effects are off): nothing is heard.
 */
export function useMoments(events: BoardEvents | null, handler: (moment: readonly BoardEvent[]) => void) {
  const handlerRef = useRef(handler);
  useLayoutEffect(() => {
    handlerRef.current = handler;
  });
  useEffect(() => (events ? events.subscribe((moment) => handlerRef.current(moment)) : undefined), [events]);
}

/** Timers that die with the component. */
export function useTimers() {
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);
  return useRef({
    later(ms: number, action: () => void) {
      const timer = setTimeout(() => {
        timers.current.delete(timer);
        action();
      }, Math.max(0, ms));
      timers.current.add(timer);
    },
    clear() {
      timers.current.forEach(clearTimeout);
      timers.current.clear();
    },
  }).current;
}
