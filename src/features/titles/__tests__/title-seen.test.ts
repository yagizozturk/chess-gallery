import { beforeEach, describe, expect, it, jest } from "@jest/globals";

import { RULES } from "@/features/titles/__tests__/rules-fixture";
import { placeAt } from "@/features/titles/title-rules";
import { createTitleSeen } from "@/features/titles/title-seen";
import { createMemoryStore } from "@/lib/kv-store";

jest.mock("@/lib/analytics", () => ({ track: () => undefined }));

const at = (total: number) => placeAt(total, RULES);

describe("title seen", () => {
  const report = jest.fn<(level: number) => void>();
  let seen: ReturnType<typeof createTitleSeen>;
  beforeEach(() => {
    report.mockClear();
    const kv = createMemoryStore();
    seen = createTitleSeen(() => kv, report);
  });

  it("celebrates nothing of the past", () => {
    seen.note("a", at(5000));
    expect(seen.isDue("a", at(5000))).toBe(false);
    expect(report).not.toHaveBeenCalled();
  });

  it("reports each new level once", () => {
    seen.note("a", at(10));
    seen.note("a", at(25));
    seen.note("a", at(30));
    expect(report.mock.calls).toEqual([[2]]);
    expect(seen.isDue("a", at(30))).toBe(false);
  });

  it("keeps a new title until it has been celebrated", () => {
    seen.note("a", at(100));
    seen.note("a", at(125));
    expect(seen.isDue("a", at(125))).toBe(true);
    seen.celebrated("a", at(125));
    expect(seen.isDue("a", at(125))).toBe(false);
    expect(seen.isDue("b", at(125))).toBe(false);
  });
});
