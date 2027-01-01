import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { Alert, type AlertButton, AppState } from "react-native";
import { createRoot, type Root } from "test-renderer";

import type { BasicsRecord } from "@/api/basics";
import { BasicsSync } from "@/features/basics/basics-sync";
import { LESSONS } from "@/features/basics/lessons";
import { type BasicsStore, createBasicsStore } from "@/features/basics/store";
import { useBasicsGiven } from "@/features/basics/use-basics";
import { useSkipBasics } from "@/features/basics/use-skip-basics";
import { createMemoryStore, type KeyValueStore } from "@/lib/kv-store";
import "@/i18n";

// How the lessons ended reaches the server (specs/038-learn-the-basics, §7): at once, or whenever the
// connection is there again; and the player who leaves them out.

const PLAYER = "player-1";
const ids = LESSONS.map(({ id }) => id);

type Answer = { data: unknown; error: { message: string; code: string; details: string; hint: string } | null };
const mockRpc = jest.fn<(name: string, args: unknown) => Promise<Answer>>();
let mockSessionOf: string | null = PLAYER;
jest.mock("@/lib/supabase", () => ({
  supabase: {
    rpc: (name: string, args: unknown) => mockRpc(name, args),
    auth: { getSession: async () => ({ data: { session: mockSessionOf ? { user: { id: mockSessionOf } } : null } }) },
  },
}));
jest.mock("@/features/auth/auth-provider", () => ({ useAuth: () => ({ status: "signed-in", session: { user: { id: "player-1" } } }) }));
jest.mock("@react-native-community/netinfo", () => ({}));

const mockReport = jest.fn();
jest.mock("@/lib/error-tracking", () => ({ reportError: (...args: unknown[]) => mockReport(...args) }));
const mockTrack = jest.fn();
jest.mock("@/lib/analytics", () => ({ track: (...args: unknown[]) => mockTrack(...args) }));

let mockStore: BasicsStore;
jest.mock("@/features/basics/store", () => {
  const actual = jest.requireActual<typeof import("@/features/basics/store")>("@/features/basics/store");
  const { useSyncExternalStore } = jest.requireActual<typeof import("react")>("react");
  return {
    ...actual,
    basicsStore: () => mockStore,
    useBasicsProgress: (userId: string) => useSyncExternalStore(mockStore.subscribe, () => mockStore.get(userId)),
  };
});

let phone: KeyValueStore;
let client: QueryClient;
let root: Root;
/** Who hears that the app comes to the foreground. */
const foreground = new Set<() => void>();
const toForeground = () => [...foreground].forEach((listener) => listener());

const answers = (status: string): Answer => ({ data: status, error: null });
const REFUSED: Answer = { data: null, error: { message: "fetch failed", code: "", details: "", hint: "" } };

async function launch(active = true) {
  mockStore = createBasicsStore(phone);
  root = createRoot();
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <BasicsSync active={active} />
      </QueryClientProvider>,
    );
  });
}
const close = () => act(async () => root.unmount());
const go = (online: boolean) => act(async () => onlineManager.setOnline(online));
const finish = () => act(async () => ids.forEach((id) => mockStore.complete(PLAYER, id)));
const sent = () => mockRpc.mock.calls.map(([name, args]) => [name, (args as { p_status: string }).p_status]);

beforeEach(() => {
  mockRpc.mockReset().mockResolvedValue(answers("finished"));
  mockReport.mockReset();
  mockTrack.mockReset();
  mockSessionOf = PLAYER;
  phone = createMemoryStore();
  client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  onlineManager.setOnline(true);
  foreground.clear();
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, listener) => {
    const hear = () => (listener as (state: string) => void)("active");
    foreground.add(hear);
    return { remove: () => foreground.delete(hear) } as unknown as ReturnType<typeof AppState.addEventListener>;
  });
});

afterEach(async () => {
  await close();
  client.clear();
  onlineManager.setOnline(true);
  jest.restoreAllMocks();
});

describe("how the lessons ended, on the server", () => {
  it("nothing is sent while they go on, and the end at once", async () => {
    await launch();
    await act(async () => {
      mockStore.choose(PLAYER);
      ids.slice(0, 23).forEach((id) => mockStore.complete(PLAYER, id));
    });
    expect(sent()).toEqual([]);

    await act(async () => void mockStore.complete(PLAYER, ids[23]!));
    expect(sent()).toEqual([["record_basics", "finished"]]);
    expect(mockStore.get(PLAYER)).toEqual(expect.objectContaining({ outcome: "finished", sent: true }));
    expect(client.getQueryData(["basics", PLAYER])).toEqual({ outcome: "finished", newToChess: true } satisfies BasicsRecord);
  });

  it("finished offline: sent once, when the connection is back", async () => {
    await launch();
    await go(false);
    await finish();
    expect(mockStore.get(PLAYER)).toEqual(expect.objectContaining({ outcome: "finished", sent: false }));
    await act(async () => toForeground());
    expect(sent()).toEqual([]);

    await go(true);
    expect(sent()).toEqual([["record_basics", "finished"]]);
    await act(async () => toForeground());
    await go(false);
    await go(true);
    expect(sent()).toHaveLength(1);
    expect(mockReport).not.toHaveBeenCalled();
  });

  it("finished offline and the app closed: sent at the next launch online", async () => {
    await launch();
    await go(false);
    await finish();
    await close();

    await launch();
    expect(sent()).toEqual([]);
    await close();
    onlineManager.setOnline(true);
    await launch();
    expect(sent()).toEqual([["record_basics", "finished"]]);
    await close();
    // And never again.
    await launch();
    expect(sent()).toHaveLength(1);
  });

  it("the server did not take it: told to Sentry, tried again when the app comes back", async () => {
    mockRpc.mockResolvedValueOnce(REFUSED);
    await launch();
    await finish();
    expect(mockReport).toHaveBeenCalledTimes(1);
    expect(mockStore.get(PLAYER)?.sent).toBe(false);
    await act(async () => toForeground());
    expect(sent()).toHaveLength(2);
    expect(mockStore.get(PLAYER)?.sent).toBe(true);
  });

  it("the connection went while it was sent: nothing to report", async () => {
    mockRpc.mockImplementationOnce(async () => {
      onlineManager.setOnline(false);
      return REFUSED;
    });
    await launch();
    await finish();
    expect(mockReport).not.toHaveBeenCalled();
    await go(true);
    expect(mockStore.get(PLAYER)?.sent).toBe(true);
  });

  it("never for somebody else's session, nor before the app is open", async () => {
    mockSessionOf = "player-2";
    await launch();
    await finish();
    expect(sent()).toEqual([]);
    await close();

    mockSessionOf = PLAYER;
    await launch(false);
    expect(sent()).toEqual([]);
  });

  it("skipped here, finished on another phone: the server's word is kept", async () => {
    await launch();
    await act(async () => mockStore.skip(PLAYER));
    expect(sent()).toEqual([["record_basics", "skipped"]]);
    expect(client.getQueryData(["basics", PLAYER])).toEqual({ outcome: "finished", newToChess: true });
  });
});

describe("I already know this", () => {
  let skip: () => void;
  let given: ReturnType<typeof useBasicsGiven>;
  const alert = () => jest.mocked(Alert.alert).mock.calls[0]!;

  async function openMap(done: number) {
    jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    client.setQueryData(["profile", PLAYER], { id: PLAYER, display_name: "Brave Monet", start_level: "beginner" });
    client.setQueryDefaults(["profile"], { staleTime: Infinity });
    client.setQueryData(["basics", PLAYER], { outcome: null, newToChess: true });
    client.setQueryDefaults(["basics"], { staleTime: Infinity });
    mockStore = createBasicsStore(phone);
    mockStore.choose(PLAYER);
    ids.slice(0, done).forEach((id) => mockStore.complete(PLAYER, id));
    function Link() {
      skip = useSkipBasics();
      given = useBasicsGiven();
      return null;
    }
    root = createRoot();
    await act(async () =>
      root.render(
        <QueryClientProvider client={client}>
          <Link />
        </QueryClientProvider>,
      ),
    );
  }

  it("asks first; no leaves everything as it is", async () => {
    await openMap(5);
    skip();
    const [title, message, buttons] = alert();
    expect([title, message]).toEqual(["Skip the lessons?", expect.any(String)]);
    expect((buttons as AlertButton[]).map(({ text, style }) => [text, style])).toEqual([["Keep learning", "cancel"], ["Skip", undefined]]);
    expect((buttons as AlertButton[])[0]!.onPress).toBeUndefined();
    expect(mockStore.get(PLAYER)?.outcome).toBeNull();
    expect(mockTrack).not.toHaveBeenCalled();
  });

  it("yes: skipped, and the analytics hear at which lesson", async () => {
    await openMap(5);
    skip();
    await act(async () => (alert()[2] as AlertButton[])[1]!.onPress!());
    expect(mockStore.get(PLAYER)).toEqual(expect.objectContaining({ outcome: "skipped", sent: false }));
    expect(mockTrack.mock.calls).toEqual([["basics_skipped", { lesson: "bishop-2" }]]);
  });

  it("the first real puzzle promises a first piece or painting only to who has none yet", async () => {
    await openMap(0);
    expect(given).toEqual({ piece: false, painting: false });
    await act(async () => void mockStore.complete(PLAYER, ids[0]!));
    expect(given).toEqual({ piece: true, painting: false });
    await act(async () => mockStore.skip(PLAYER));
    expect(given).toEqual({ piece: true, painting: false });
    await finish();
    expect(given).toEqual({ piece: true, painting: true });
  });
});
