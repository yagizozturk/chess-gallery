/**
 * Stands between the app and the screens stack, so a Maestro flow can ask for what a tap cannot reach,
 * with no code for it in the app. It passes every request on, and answers the flows under /__screens/
 * (scripts/screens/flows/control.js):
 *
 *   scene     PlayerState   the state of the next guest who signs up; failures and snapshots are cleared
 *   fail      { match }     requests whose path contains `match` lose their connection; {} ends it
 *   slow      { match, ms } those requests wait first
 *   snap      { match, ms, name } a screenshot `ms` after such a request is answered: moments too short
 *                           for Maestro's own takeScreenshot
 *   catch     { name, gold } watches the top of the screen for a short notification (a tap in Maestro lasts
 *                           longer than the notification does) and keeps the picture that shows it; gold:
 *                           waits for a yellow one, when the screen under it changes too
 *   caught    {}            waits for that picture
 *   wait      ms            answers after that long: a pause for the flow
 *   solution  {}            where to tap to solve the puzzle on screen, and a wrong move
 *   bonus     {}            the same for the bonus game the wheel gave: moves, or right and wrong squares
 *   expire    {}            the attempt on screen has been idle too long
 *   empty     { empty }     every painting off the map, or back on it
 *   quiet     { quiet }     nobody has won a brush this week, or back again
 */
import { spawn } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import sharp from "sharp";

import { bonusSolution, expireAttempt, type PlayerState, preparePlayer, setMapEmpty, setQuietWeek, solution } from "./players.ts";
import { API_PORT, PROXY_PORT } from "./stack.ts";

const CONTROL = "/__screens/";
/** With a saved account the first session is short, so the app asks for a new one, with the account in it, at the next launch. */
const SHORT_SESSION_S = 60;

/** Where notifications come (src/components/toast.tsx), in the screenshot's pixels: beside the island, above the map. */
const TOAST_AREA = { left: 210, top: 215, width: 420, height: 110 };
/** How long to watch for one, the mean change of a pixel (0-255) that counts as one, and how much more red than blue a gold one is. */
const CATCH_MS = 30_000;
const CATCH_CHANGE = 12;
const GOLD = 60;

export type Proxy = { close: () => Promise<void> };

export async function startProxy({ simulator, shots }: { simulator: string; shots: string }): Promise<Proxy> {
  let scene: PlayerState = {};
  /** The scene waits for its guest; the next one (the account deleted, signed out) starts from nothing. */
  let waiting = true;
  let userId = "";
  let fail: { match?: string } = {};
  let slow: { match?: string; ms?: number } = {};
  let snaps: { match: string; ms: number; name: string }[] = [];

  let caught: Promise<void> = Promise.resolve();

  const shoot = (file: string) =>
    new Promise<void>((resolve, reject) => {
      const child = spawn("xcrun", ["simctl", "io", simulator, "screenshot", file], { stdio: "ignore" });
      child.once("error", reject).once("exit", (code) => (code === 0 ? resolve() : reject(new Error(`simctl screenshot: ${code}`))));
    });

  const shotFile = (name: string) => {
    const file = join(shots, `${name}.png`);
    mkdirSync(dirname(file), { recursive: true });
    return file;
  };

  const top = (file: string) => sharp(file).extract(TOAST_AREA).removeAlpha().raw().toBuffer();
  /** Mean of `value` over the pixels' bytes. */
  const mean = (bytes: Buffer, value: (byte: number, index: number) => number) =>
    bytes.reduce((sum, byte, index) => sum + value(byte, index), 0) / bytes.length;

  /** Resolves once watching has begun; `caught` holds the rest. */
  const startCatch = async (name: string, gold: boolean) => {
    const folder = mkdtempSync(join(tmpdir(), "screens-"));
    const file = join(folder, "shot.png");
    await shoot(file);
    const before = await top(file);
    const watch = async () => {
      try {
        for (const end = Date.now() + CATCH_MS; Date.now() < end; ) {
          await shoot(file);
          const now = await top(file);
          const shown = gold
            ? 3 * mean(now, (byte, index) => [byte, 0, -byte][index % 3]!) > GOLD
            : mean(now, (byte, index) => Math.abs(byte - before[index]!)) > CATCH_CHANGE;
          if (!shown) continue;
          // Once more: it has come in by then.
          await new Promise((resolve) => setTimeout(resolve, 300));
          await shoot(file);
          copyFileSync(file, shotFile(name));
          return;
        }
        throw new Error(`No notification for ${name}`);
      } finally {
        rmSync(folder, { recursive: true, force: true });
      }
    };
    caught = watch();
    caught.catch(() => undefined);
  };

  const control = async (action: string, body: Record<string, unknown>): Promise<unknown> => {
    switch (action) {
      case "wait":
        await new Promise((resolve) => setTimeout(resolve, Number(body)));
        return {};
      case "scene":
        [scene, waiting, fail, slow, snaps] = [body as PlayerState, true, {}, {}, []];
        setMapEmpty(false);
        setQuietWeek(false);
        return {};
      case "quiet":
        setQuietWeek(body.quiet === true);
        return {};
      case "fail":
        fail = body;
        return {};
      case "slow":
        slow = body;
        return {};
      case "snap":
        snaps.push(body as (typeof snaps)[number]);
        return {};
      case "catch":
        await startCatch(String(body.name), body.gold === true);
        return {};
      case "caught":
        await caught;
        return {};
      case "solution":
        return solution(userId);
      case "bonus":
        return bonusSolution(userId);
      case "expire":
        expireAttempt(userId);
        return {};
      case "empty":
        setMapEmpty(body.empty === true);
        return {};
      default:
        throw new Error(`Unknown action: ${action}`);
    }
  };

  const server = http.createServer((request, response) => {
    const path = request.url ?? "/";
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      const body = Buffer.concat(chunks);
      if (path.startsWith(CONTROL)) {
        control(path.slice(CONTROL.length), JSON.parse(body.toString() || "{}") as Record<string, unknown>).then(
          (answer) => response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(answer)),
          (error: unknown) => {
            console.error(`${path}: ${String(error)}`);
            response.writeHead(500).end(String(error));
          },
        );
        return;
      }
      if (fail.match && path.includes(fail.match)) {
        request.socket.destroy();
        return;
      }
      setTimeout(() => forward(request, response, path, body), slow.match && path.includes(slow.match) ? slow.ms : 0);
    });
  });

  const forward = (request: http.IncomingMessage, response: http.ServerResponse, path: string, body: Buffer) => {
    const { "accept-encoding": _, ...headers } = request.headers;
    const upstream = http.request({ port: API_PORT, path, method: request.method, headers }, (answer) => {
      const chunks: Buffer[] = [];
      answer.on("data", (chunk: Buffer) => chunks.push(chunk));
      answer.on("end", () => {
        let data: Buffer = Buffer.concat(chunks);
        try {
          if (path.startsWith("/auth/v1/signup") && answer.statusCode === 200) data = onSignUp(data);
        } catch (error) {
          console.error(`The scene could not be prepared: ${String(error)}`);
          request.socket.destroy();
          return;
        }
        const { "transfer-encoding": __, ...answered } = answer.headers;
        response.writeHead(answer.statusCode ?? 502, { ...answered, "content-length": data.length }).end(request.method === "HEAD" ? undefined : data);
        const due = snaps.filter((snap) => path.includes(snap.match));
        snaps = snaps.filter((snap) => !due.includes(snap));
        for (const { ms, name } of due) setTimeout(() => void shoot(shotFile(name)).catch((error: unknown) => console.error(`${name}: ${String(error)}`)), ms);
      });
    });
    upstream.on("error", () => request.socket.destroy());
    upstream.end(body);
  };

  /** A new guest: into the scene's state before the app hears of them. */
  const onSignUp = (data: Buffer): Buffer => {
    const session = JSON.parse(data.toString()) as { user: { id: string }; expires_in: number; expires_at: number };
    userId = session.user.id;
    if (!waiting) return data;
    waiting = false;
    preparePlayer(userId, scene);
    if (!scene.linked) return data;
    return Buffer.from(JSON.stringify({ ...session, expires_in: SHORT_SESSION_S, expires_at: Math.floor(Date.now() / 1000) + SHORT_SESSION_S }));
  };

  await new Promise<void>((resolve, reject) => server.once("error", reject).listen(PROXY_PORT, "127.0.0.1", resolve));
  return {
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}
