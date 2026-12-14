import { describe, expect, it, jest } from "@jest/globals";

import { type BoardEvent, createBoardEvents, eventOf, eventsOf } from "@/features/puzzle/board/effects/events";
import { PARTICLE_BUDGET, PARTICLE_POOLS } from "@/features/puzzle/board/effects/timing";

const WRONG: BoardEvent = { type: "wrong", square: "e4", at: 0 };
const RESET: BoardEvent = { type: "reset", at: 0 };

describe("the board event stream", () => {
  it("gives each moment to every listener, in the order they joined", () => {
    const events = createBoardEvents();
    const heard: string[] = [];
    events.subscribe((moment) => heard.push(`a:${moment.map((event) => event.type).join("+")}`));
    events.subscribe((moment) => heard.push(`b:${moment.map((event) => event.type).join("+")}`));

    events.emit([WRONG]);
    events.emit([RESET, WRONG]);

    expect(heard).toEqual(["a:wrong", "b:wrong", "a:reset+wrong", "b:reset+wrong"]);
  });

  it("stops calling a listener that left", () => {
    const events = createBoardEvents();
    const listener = jest.fn();
    const leave = events.subscribe(listener);
    events.emit([WRONG]);
    leave();
    events.emit([WRONG]);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("does not publish an empty moment", () => {
    const events = createBoardEvents();
    const listener = jest.fn();
    events.subscribe(listener);
    events.emit([]);
    expect(listener).not.toHaveBeenCalled();
  });

  it("fixes who hears a moment when it is published", () => {
    const events = createBoardEvents();
    const late = jest.fn();
    const leaving = jest.fn();
    let leave = () => undefined as void;
    events.subscribe(() => {
      events.subscribe(late);
      leave();
    });
    leave = events.subscribe(leaving);

    events.emit([WRONG]);
    expect(late).not.toHaveBeenCalled();
    expect(leaving).not.toHaveBeenCalled();

    events.emit([RESET]);
    expect(late).toHaveBeenCalledWith([RESET]);
  });

  it("keeps going when an effect throws, so the game never breaks", () => {
    const events = createBoardEvents();
    const after = jest.fn();
    const error = jest.spyOn(console, "error").mockImplementation(() => undefined);
    events.subscribe(() => {
      throw new Error("broken effect");
    });
    events.subscribe(after);

    expect(() => events.emit([WRONG])).not.toThrow();
    expect(after).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it("picks the events of one type in a moment", () => {
    const moment: BoardEvent[] = [WRONG, RESET, { type: "wrong", square: "d4", at: 220 }];
    expect(eventsOf(moment, "wrong").map((event) => event.square)).toEqual(["e4", "d4"]);
    expect(eventOf(moment, "reset")).toBe(RESET);
    expect(eventOf(moment, "move")).toBeUndefined();
  });
});

describe("particle budget", () => {
  it("never puts more than 30 small parts on screen", () => {
    const pools = Object.values(PARTICLE_POOLS).reduce((sum, size) => sum + size, 0);
    expect(PARTICLE_BUDGET).toBe(30);
    expect(pools).toBeLessThanOrEqual(PARTICLE_BUDGET);
  });
});
