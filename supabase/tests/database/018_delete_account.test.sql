-- Account deletion (specs/027): the delete-account edge function deletes the auth user; everything the
-- player has must go with it through on delete cascade, the leaderboard must drop them, and nobody
-- else's data may be touched.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Every foreign key from a public table to a player's rows deletes with them. A new player table with
-- restrict / no action would make the edge function's deleteUser fail: this catches it.
select is(
  (select coalesce(array_agg(format('%s → %s (%s)', conrelid::regclass, confrelid::regclass, confdeltype) order by 1), '{}')
     from pg_constraint
    where contype = 'f'
      and connamespace = 'public'::regnamespace
      and confrelid in ('auth.users'::regclass, 'public.profiles'::regclass)
      and confdeltype <> 'c'),
  '{}'::text[],
  'every reference to auth.users or profiles cascades'
);
select is(
  (select coalesce(array_agg(format('%s → %s (%s)', conrelid::regclass, confrelid::regclass, confdeltype) order by 1), '{}')
     from pg_constraint
    where contype = 'f'
      and connamespace = 'public'::regnamespace
      and confrelid in ('public.puzzle_attempts'::regclass, 'public.guess_attempts'::regclass)
      and confdeltype not in ('c', 'n')),
  '{}'::text[],
  'references to a player''s attempts cascade or set null'
);

-- Gone: a guest with progress in every table. Kept: another player.
insert into auth.users (id, email, raw_user_meta_data, aud, role, is_anonymous)
values
  ('18181818-1818-4018-8018-000000000001', null, '{}', 'authenticated', 'authenticated', true),
  ('18181818-1818-4018-8018-000000000002', 'kept@test.local', '{"full_name": "Kept"}', 'authenticated', 'authenticated', false);

update public.profiles set display_name = 'Gone Guest', start_level = 'medium' where id = '18181818-1818-4018-8018-000000000001';

create temp table fixture as
select c.id as chapter_id, c.section_id, (select id from public.puzzles order by id limit 1) as puzzle_id,
       (select id from public.achievements order by id limit 1) as achievement_id
  from public.chapters c
 order by c.id
 limit 1;

insert into public.player_ratings (user_id, rating, rd, volatility)
select id, 1500, 200, 0.06 from (values ('18181818-1818-4018-8018-000000000001'::uuid), ('18181818-1818-4018-8018-000000000002'::uuid)) u(id)
on conflict (user_id) do nothing;

insert into public.puzzle_attempts (id, user_id, puzzle_id, chapter_id, status, started_at, finished_at, duration_ms, coins_earned)
select u.attempt, u.id, f.puzzle_id, f.chapter_id, 'completed', now() - interval '1 minute', now(), 60000, 10
  from fixture f,
       (values ('18181818-1818-4018-8018-000000000001'::uuid, '18181818-1818-4018-8018-0000000000a1'::uuid),
               ('18181818-1818-4018-8018-000000000002'::uuid, '18181818-1818-4018-8018-0000000000a2'::uuid)) u(id, attempt);

insert into public.player_progress (user_id, chapter_id, puzzle_id)
select u.id, f.chapter_id, f.puzzle_id
  from fixture f, (values ('18181818-1818-4018-8018-000000000001'::uuid), ('18181818-1818-4018-8018-000000000002'::uuid)) u(id);

insert into public.player_section_state (user_id, section_id, tile_order)
select u.id, f.section_id, '{0,1,2}'
  from fixture f, (values ('18181818-1818-4018-8018-000000000001'::uuid), ('18181818-1818-4018-8018-000000000002'::uuid)) u(id)
on conflict do nothing;

insert into public.guess_attempts (id, user_id, section_id, input_text, normalized_text, is_correct, tiles_open)
select u.guess, u.id, f.section_id, 'mona lisa', 'mona lisa', false, 1
  from fixture f,
       (values ('18181818-1818-4018-8018-000000000001'::uuid, '18181818-1818-4018-8018-0000000000b1'::uuid),
               ('18181818-1818-4018-8018-000000000002'::uuid, '18181818-1818-4018-8018-0000000000b2'::uuid)) u(id, guess);

insert into public.currency_ledger (user_id, amount, reason, attempt_id, guess_attempt_id)
values
  ('18181818-1818-4018-8018-000000000001', 1000000, 'puzzle', '18181818-1818-4018-8018-0000000000a1', '18181818-1818-4018-8018-0000000000b1'),
  ('18181818-1818-4018-8018-000000000002', 999999, 'puzzle', '18181818-1818-4018-8018-0000000000a2', '18181818-1818-4018-8018-0000000000b2');

insert into public.player_streaks (user_id, current_clean_streak, best_clean_streak)
values ('18181818-1818-4018-8018-000000000001', 3, 3), ('18181818-1818-4018-8018-000000000002', 1, 1)
on conflict (user_id) do nothing;

insert into public.player_achievements (user_id, achievement_id)
select u.id, f.achievement_id
  from fixture f, (values ('18181818-1818-4018-8018-000000000001'::uuid), ('18181818-1818-4018-8018-000000000002'::uuid)) u(id)
 where f.achievement_id is not null;

create function pg_temp.rows_of(p_user uuid) returns jsonb language sql as $$
  select jsonb_build_object(
    'profiles', (select count(*) from public.profiles where id = p_user),
    'player_ratings', (select count(*) from public.player_ratings where user_id = p_user),
    'player_progress', (select count(*) from public.player_progress where user_id = p_user),
    'puzzle_attempts', (select count(*) from public.puzzle_attempts where user_id = p_user),
    'currency_ledger', (select count(*) from public.currency_ledger where user_id = p_user),
    'player_streaks', (select count(*) from public.player_streaks where user_id = p_user),
    'player_achievements', (select count(*) from public.player_achievements where user_id = p_user),
    'player_section_state', (select count(*) from public.player_section_state where user_id = p_user),
    'guess_attempts', (select count(*) from public.guess_attempts where user_id = p_user),
    'identities', (select count(*) from auth.identities where user_id = p_user)
  )
$$;

create function pg_temp.on_board(p_name text) returns boolean language sql as $$
  select exists (
    select 1 from jsonb_array_elements(public.get_leaderboard('all_time', 50) -> 'entries') e
     where e ->> 'display_name' = p_name
  )
$$;

-- Before: the guest has a row in every player table and leads the leaderboard.
select ok(
  (select bool_and(value::int > 0) from jsonb_each_text(pg_temp.rows_of('18181818-1818-4018-8018-000000000001')) where key <> 'identities'),
  'before: the guest has rows in every player table'
);

set local role authenticated;
set local request.jwt.claims = '{"sub": "18181818-1818-4018-8018-000000000002", "role": "authenticated"}';
select ok(pg_temp.on_board('Gone Guest'), 'before: the guest is on the leaderboard');
reset role;

-- What auth.admin.deleteUser does.
delete from auth.users where id = '18181818-1818-4018-8018-000000000001';

select ok(
  (select bool_and(value::int = 0) from jsonb_each_text(pg_temp.rows_of('18181818-1818-4018-8018-000000000001'))),
  'after: no row of the deleted player is left'
);
select ok(
  (select bool_and(value::int > 0) from jsonb_each_text(pg_temp.rows_of('18181818-1818-4018-8018-000000000002')) where key <> 'identities'),
  'after: the other player keeps every row'
);
select is(
  (select attempt_id from public.currency_ledger where user_id = '18181818-1818-4018-8018-000000000002'),
  '18181818-1818-4018-8018-0000000000a2'::uuid,
  'after: the other player''s ledger still points at their attempt'
);

set local role authenticated;
set local request.jwt.claims = '{"sub": "18181818-1818-4018-8018-000000000002", "role": "authenticated"}';
select ok(not pg_temp.on_board('Gone Guest'), 'after: the deleted player is off the leaderboard');
select ok(pg_temp.on_board('Kept'), 'after: the other player is still on it');
reset role;

select * from finish();
rollback;
