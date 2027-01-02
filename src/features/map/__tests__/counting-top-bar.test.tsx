import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act } from "react";
import { createRoot, type Root } from "test-renderer";

import { DROP_MS, DROP_WAIT_MS, expectBrushDrop } from "@/features/map/brush-drop";
import { CountingTopBar } from "@/features/map/counting-top-bar";

// The brushes of a puzzle given up, counting down on the map (specs/041-result-polish).

let mockStill = false;
jest.mock("react-native-reanimated", () => ({ useReducedMotion: () => mockStill }));
let mockShown: number[] = [];
jest.mock("@/features/map/top-bar", () => ({
  TopBar: ({ coins }: { coins: number }) => {
    mockShown.push(coins);
    return null;
  },
}));

let root: Root;
const show = (coins: number, inFront = true, userId = "player-1") =>
  act(async () => root.render(<CountingTopBar coins={coins} cleanStreak={0} pending={false} userId={userId} inFront={inFront} />));
const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));
const now = () => mockShown.at(-1);

beforeEach(async () => {
  jest.useFakeTimers();
  mockStill = false;
  root = createRoot();
  await show(500, false);
  mockShown = [];
});
afterEach(async () => {
  // More than was had: whatever waits is over.
  await show(1000);
  await act(async () => root.unmount());
  jest.useRealTimers();
});

describe("the brushes on the map", () => {
  it("keep their number until the map is in front, then count down once", async () => {
    await act(async () => expectBrushDrop("player-1", 500));
    await show(490, false);
    await wait(2000);
    expect(now()).toBe(500);
    await show(490);
    await wait(DROP_WAIT_MS - 50);
    expect(now()).toBe(500);
    mockShown = [];
    for (let ms = 0; ms <= DROP_MS + 200; ms += 20) await wait(20);
    expect(now()).toBe(490);
    expect(mockShown.length).toBeGreaterThan(4);
    expect([...mockShown].sort((a, b) => b - a)).toEqual(mockShown);

    await show(480);
    expect(now()).toBe(480);
  });

  it("offline the number waits for the sync", async () => {
    await act(async () => expectBrushDrop("player-1", 500));
    await show(500);
    await wait(5000);
    expect(now()).toBe(500);
    await show(494);
    expect(now()).toBe(500);
    await wait(DROP_WAIT_MS + DROP_MS + 200);
    expect(now()).toBe(494);
  });

  it("with Reduce Motion the new number is there at once", async () => {
    mockStill = true;
    await act(async () => expectBrushDrop("player-1", 500));
    await show(490);
    expect(mockShown).not.toContain(495);
    expect(now()).toBe(490);
  });

  it("nothing counts for brushes won since, for another player, or without a puzzle given up", async () => {
    await show(490);
    expect(now()).toBe(490);
    await act(async () => expectBrushDrop("player-1", 490));
    await show(300, true, "player-2");
    expect(now()).toBe(300);
    await show(495);
    expect(now()).toBe(495);
    await show(480);
    expect(now()).toBe(480);
  });
});
