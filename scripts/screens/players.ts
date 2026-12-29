/**
 * The players of the screen map: puts a guest who has just signed up into the state a screen needs, with
 * the game's own RPCs (every solve is a real one), and reads the solution of the puzzle they are on.
 */
import { Chess, type Square } from "chess.js";

import { sql } from "./stack.ts";

/** Seed puzzles with a clear picture, short enough to play by tapping. */
const PUZZLES = {
  /** A knight sacrifice with check, then the queen: two moves of the player. */
  attack: "da4a3433-b60d-568b-981e-98559634e88f",
  /** One move, mate. */
  mate: "66f92a78-4f67-5e9e-b61c-823f4f6fbc0a",
  /** Starts with a pawn on its last square. */
  promotion: "13f7d7f4-ab40-52ef-a7e9-cd7d1ed19fb1",
} as const;

/** A bonus game of each kind (bonus_games.source_key), picked for the same reasons. */
const BONUS_GAMES = {
  /** Three squares to find: Maestro's taps are slow and the clock runs. */
  bombs: "check_bombs:01LYN",
  blunder: "find_blunder:000hf",
  /** Two moves to find. */
  famous: "famous_game:morphy-opera-1858",
  opening: "opening:italian-game",
} as const;

export type PlayerState = {
  /** false: the guest stays on the welcome screen. */
  onboarded?: boolean;
  name?: string;
  /** Steps solved, in the map's order. */
  solved?: number;
  /** Paintings named from their first tile, from the start of the map (instead of `solved`). */
  named?: number;
  /** The brush total. */
  brushes?: number;
  /** Puzzles in a row without a mistake. */
  cleanStreak?: number;
  /** Days in a row with a solve, up to yesterday, or up to today with `playedToday`. */
  days?: number;
  playedToday?: boolean;
  /** The puzzle of the step to play. */
  puzzle?: keyof typeof PUZZLES;
  /** The first open wheel has been spun and gave this game. Without it the wheel waits for its spin. */
  bonus?: keyof typeof BONUS_GAMES;
  /** The account is saved with Google (the app sees it at the next launch). */
  linked?: boolean;
};

/** Other visitors for the leaderboard: name, brushes. */
const RIVALS: [string, number][] = [
  ["Dream Canvas", 1340], ["Quiet Palette", 1120], ["Blue Studio", 905], ["Night Guard", 760], ["Golden Frame", 640], ["Little Pawn", 515],
  ["Stormy Sea", 430], ["Sunflower", 320], ["Lost Knight", 240], ["Watercolor", 150], ["Crossing Bishop", 85], ["New Visitor", 20],
];

const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;

export function preparePlayer(userId: string, state: PlayerState): void {
  if (!/^[0-9a-f-]{36}$/.test(userId)) throw new Error(`Not a user id: ${userId}`);
  if (state.onboarded === false) return;
  const id = `'${userId}'::uuid`;
  const { solved = 0, named = 0, days = 0, playedToday = false } = state;
  const solve = (chapter: string) => `
         select * into v_attempt from public.start_puzzle_attempt(${chapter});
         update public.puzzle_attempts set started_at = started_at - interval '10 seconds' where id = v_attempt.attempt_id;
         v_moves := private.player_move_count(v_attempt.moves);
         perform public.save_puzzle_attempt(v_attempt.attempt_id, 'completed', 9000, v_moves, 0, 0, v_moves);`;
  const statements = [
    // The guests of the scenes before: off the leaderboard, and their name is free again.
    `delete from auth.users u where u.id <> ${id} and not exists (
       select 1 from public.profiles p where p.id = u.id and p.display_name in (${RIVALS.map(([name]) => quote(name)).join(", ")}))`,
    // The same shuffled tiles and puzzles on every run.
    "select setseed(0.42)",
    // Never handed out by chance: a player gets one only when the scene asks for it.
    `update public.puzzles set is_active = false where is_active and id in (${Object.values(PUZZLES).map(quote).join(", ")})`,
    `select set_config('request.jwt.claims', '{"sub":"${userId}","role":"authenticated"}', false)`,
    `select public.complete_onboarding('medium', ${quote(state.name ?? "Cheerful Painter")})`,
    `do $$
     declare v_attempt record; v_moves integer; v_section record;
     begin
       for i in 1..${Math.trunc(solved)} loop${solve(`private.current_chapter_id(${id})`)}
       end loop;
       for v_section in select id, painting_id from public.sections where is_active order by order_index limit ${Math.trunc(named)} loop${solve(
         "(select id from public.chapters where section_id = v_section.id order by order_index limit 1)",
       )}
         perform public.guess_painting(v_section.id, (select answer from public.painting_answers where painting_id = v_section.painting_id limit 1), 'en');
       end loop;
     end $$`,
    // Those solves raised the rating: an ordinary one keeps gains and losses ordinary.
    `update public.player_ratings set rating = 1200, rd = 80 where user_id = ${id}`,
  ];
  if (state.brushes !== undefined) {
    statements.push(
      `delete from public.currency_ledger where user_id = ${id}`,
      ...(state.brushes > 0 ? [`insert into public.currency_ledger (user_id, amount, reason) values (${id}, ${Math.trunc(state.brushes)}, 'achievement')`] : []),
    );
  }
  if (state.cleanStreak !== undefined) {
    const streak = Math.trunc(state.cleanStreak);
    statements.push(
      `insert into public.player_streaks (user_id, current_clean_streak, best_clean_streak) values (${id}, ${streak}, ${streak})
       on conflict (user_id) do update set current_clean_streak = ${streak}, best_clean_streak = ${streak}`,
    );
  }
  // The solves spread over the streak's days; with none, all of them long ago.
  const ago = days > 0 ? `((n - 1) % ${Math.trunc(days)}) + ${playedToday ? 0 : 1}` : playedToday ? "0" : "10";
  statements.push(
    `update public.puzzle_attempts a set finished_at = a.finished_at - make_interval(days => (${ago})::integer)
     from (select id, row_number() over (order by created_at, id) as n from public.puzzle_attempts where user_id = ${id} and status = 'completed') r
     where r.id = a.id`,
  );
  if (state.puzzle) {
    statements.push(
      `select private.ensure_section_state(${id}, (select section_id from public.chapters where id = private.current_chapter_id(${id})))`,
      `insert into public.puzzle_attempts (user_id, puzzle_id, chapter_id, status)
       values (${id}, '${PUZZLES[state.puzzle]}', private.current_chapter_id(${id}), 'started')`,
    );
  }
  if (state.bonus) {
    statements.push(
      `insert into public.player_wheels (user_id, wheel_id, game_id)
       select ${id}, w.id, (select g.id from public.bonus_games g where g.source_key = ${quote(BONUS_GAMES[state.bonus])})
       from public.bonus_wheels w join public.sections s on s.id = w.section_id
       where private.wheel_open(${id}, w) order by s.order_index, w.after_step limit 1`,
      // The longest clock for Check bombs.
      `update public.player_ratings set rating = 900 where user_id = ${id}`,
    );
  }
  if (state.linked) {
    const email = "cheerful.painter@example.com";
    statements.push(
      `insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
       values ('screens-${userId}', ${id}, '{"sub":"screens-${userId}","email":"${email}"}', 'google', now(), now(), now())`,
      `update auth.users set is_anonymous = false, email = 'u-${userId}@example.com' where id = ${id}`,
    );
  }
  sql(`${statements.join(";\n")};`);
}

/** The other visitors, made once per stack. */
export function seedRivals(): void {
  const values = RIVALS.map(([name, brushes]) => `(gen_random_uuid(), ${quote(name)}, ${brushes})`).join(", ");
  sql(`create temp table rivals (id uuid, name text, brushes integer);
    insert into rivals values ${values};
    insert into auth.users (id, instance_id, aud, role, is_anonymous, created_at, updated_at)
      select id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', true, now(), now() from rivals;
    insert into public.profiles (id) select id from rivals on conflict do nothing;
    update public.profiles p set display_name = r.name, start_level = 'medium' from rivals r where r.id = p.id;
    insert into public.currency_ledger (user_id, amount, reason) select id, brushes, 'achievement' from rivals;`);
}

/** The board (testID chess-board) on the simulator's screen, in points. Maestro takes no computed place inside an element. */
const BOARD = { x: 21, y: 251, square: 45 };
/** It stands lower in a bonus game, whose header is taller. */
const BONUS_BOARD = { ...BOARD, y: 259 };

/** Where a square is on the screen, for the side the board is seen from. */
function pointOf(board: typeof BOARD, side: "w" | "b"): (square: string) => string {
  const middle = (start: number, cell: number) => Math.round(start + ((side === "b" ? 7 - cell : cell) + 0.5) * board.square);
  return (square) => `${middle(board.x, "abcdefgh".indexOf(square[0]!))},${middle(board.y, 8 - Number(square[1]))}`;
}

/** Where to tap for a move, in points on the screen. */
type Tap = { from: string; to: string; promotion: string };

/** The player's moves of the puzzle on screen, and a legal move that is not the right one. */
export function solution(userId: string): { moves: Tap[]; wrong: Tap } {
  const row = sql(`select ms.start_fen || '|' || coalesce(ms.setup_move, '') || '|' || ms.moves
    from public.puzzle_attempts a join public.puzzles p on p.id = a.puzzle_id join public.move_sequences ms on ms.id = p.move_sequence_id
    where a.user_id = '${userId}' and a.started_at is not null order by a.started_at desc limit 1`);
  const [fen, setup, line] = row.split("|") as [string, string, string];
  const chess = new Chess(fen);
  const play = (uci: string) => chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  if (setup) play(setup);
  return tapsFor(chess, line.trim().split(/\s+/), pointOf(BOARD, chess.turn()));
}

/** `line` from the position on: every second move is the player's. */
function tapsFor(chess: Chess, line: string[], point: (square: string) => string): { moves: Tap[]; wrong: Tap } {
  const tap = (uci: string): Tap => ({ from: point(uci.slice(0, 2)), to: point(uci.slice(2, 4)), promotion: uci[4] ?? "" });
  // A quiet move of a piece: no capture, no check, nothing that could pass for a solution.
  const quiet = chess.moves({ verbose: true }).find((move) => !move.captured && !/[+#=]/.test(move.san) && move.piece !== "k" && !line[0]!.startsWith(`${move.from}${move.to}`));
  if (!quiet) throw new Error("No quiet wrong move in this position");
  return { moves: line.filter((_, index) => index % 2 === 0).map(tap), wrong: tap(`${quiet.from as Square}${quiet.to as Square}`) };
}

/** The bonus game the player's wheel gave: its moves as above, or its right squares and as many wrong ones. */
export function bonusSolution(userId: string): { moves: Tap[]; wrong: Tap } | { right: string[]; wrong: string[] } {
  const row = sql(`select g.start_fen || '|' || array_to_string(g.answer_squares, ' ') || '|' || array_to_string(g.moves, ' ') || '|' || coalesce(g.first_ply, 0)
    from public.player_wheels pw join public.bonus_games g on g.id = pw.game_id where pw.user_id = '${userId}' order by pw.spun_at desc limit 1`);
  const [fen, answers, line, firstPly] = row.split("|") as [string, string, string, string];
  const chess = new Chess(fen);
  if (answers) {
    const point = pointOf(BONUS_BOARD, chess.turn());
    const right = answers.split(" ");
    // The other side's pieces: a guess on any other square costs nothing in Find the blunder.
    const wrong = chess.board().flat().filter((piece) => piece !== null && piece.color !== chess.turn() && !right.includes(piece.square));
    return { right: right.map(point), wrong: wrong.map((piece) => point(piece!.square)) };
  }
  const uci = line.split(" ");
  for (const move of uci.slice(0, Number(firstPly))) chess.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] });
  return tapsFor(chess, uci.slice(Number(firstPly)), pointOf(BONUS_BOARD, chess.turn()));
}

/** The attempt on screen has had no move for 11 minutes: the next one is refused and the puzzle starts over. */
export function expireAttempt(userId: string): void {
  sql(`update public.puzzle_attempts set started_at = now() - interval '11 minutes', last_move_at = now() - interval '11 minutes'
    where user_id = '${userId}' and status = 'started' and started_at is not null`);
}

/** Nobody has won a brush since Monday (the boards' rows moved to last week), or back to now. */
export function setQuietWeek(quiet: boolean): void {
  sql(`update public.currency_ledger set created_at = now() ${quiet ? "- interval '8 days'" : ""}`);
}

/** Every painting off the map, or back on it. */
export function setMapEmpty(empty: boolean): void {
  sql(empty ? "update public.sections set is_active = false" : "update public.sections set is_active = true where tile_version > 0");
}
