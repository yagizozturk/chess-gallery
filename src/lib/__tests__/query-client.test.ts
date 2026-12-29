import { afterEach, describe, expect, it, jest } from "@jest/globals";

import { RpcError } from "@/api/errors";
import { en } from "@/i18n/en";
import { tr } from "@/i18n/tr";
import { queryClient } from "@/lib/query-client";

const mockReport = jest.fn();
jest.mock("@/lib/error-tracking", () => ({ reportError: (...args: unknown[]) => mockReport(...args) }));
jest.mock("@/lib/kv-store", () => ({ deviceStore: () => ({ getString: () => undefined, set: () => undefined, remove: () => undefined }) }));

const rpcError = (message: string) => new RpcError({ message, code: "P0001", details: "", hint: "", name: "PostgrestError" } as never);

afterEach(() => {
  queryClient.clear();
  mockReport.mockReset();
});

describe("failed calls", () => {
  it("go to Sentry with the query's name, not its ids", async () => {
    const error = rpcError("profile_not_found");
    await expect(queryClient.fetchQuery({ queryKey: ["chapterPreview", "an-id"], queryFn: () => Promise.reject(error), retry: false })).rejects.toBe(error);
    expect(mockReport.mock.calls).toEqual([[error, "chapterPreview"]]);
  });

  it("go to Sentry from a mutation too, but not what the player can put right", async () => {
    const run = (error: Error) =>
      queryClient
        .getMutationCache()
        .build(queryClient, { mutationKey: ["set_display_name"], mutationFn: () => Promise.reject(error) })
        .execute(undefined)
        .catch(() => undefined);
    await run(rpcError("display_name_taken"));
    expect(mockReport).not.toHaveBeenCalled();
    const error = new Error("Network request failed");
    await run(error);
    expect(mockReport.mock.calls).toEqual([[error, "set_display_name"]]);
  });
});

describe("the texts", () => {
  it("have no room for an error's own text", () => {
    expect(JSON.stringify([en, tr])).not.toContain("{{message}}");
  });
});
