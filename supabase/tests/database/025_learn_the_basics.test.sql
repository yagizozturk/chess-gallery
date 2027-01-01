-- Learn the Basics (specs/038-learn-the-basics): "New to chess" starts at 600, App Store 1.0's call is
-- unchanged, the lessons' end is recorded once per player and nobody else sees it, and recording it moves
-- no brush, rating, title or streak.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create function pg_temp.player(p_n integer)
returns uuid
language sql
as $$ select format('25250000-0000-4025-8025-00000000000%s', p_n)::uuid; $$;

create function pg_temp.act_as(p_user uuid)
returns void
language sql
as $$ select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true); $$;

insert into auth.users (id, email, aud, role)
select pg_temp.player(n), format('basics-%s@test.local', n), 'authenticated', 'authenticated' from generate_series(1, 8) n;

create function pg_temp.first_step()
returns uuid
language sql
as $$
  select c.id from public.chapters c join public.sections s on s.id = c.section_id
  where s.order_index = 1 and c.order_index = 1;
$$;

-- -----------------------------------------------------------------------------
-- New to chess
-- -----------------------------------------------------------------------------
set local role authenticated;

select pg_temp.act_as(pg_temp.player(1));
select is(
  (select r -> 'profile' ->> 'start_level' || ' ' || (r -> 'rating' ->> 'rating')
     from public.complete_onboarding(p_start_level => 'beginner', p_display_name => 'New Here', p_new_to_chess => true) r),
  'beginner 600', 'new to chess: a beginner at 600'
);
select is((select rating from public.player_ratings where user_id = pg_temp.player(1)), 600::double precision, 'and it is saved');
select throws_ok(
  $$ select public.complete_onboarding(p_start_level => 'beginner', p_new_to_chess => true) $$,
  '55000', 'onboarding_already_completed', 'onboarding still runs once'
);

select pg_temp.act_as(pg_temp.player(2));
select throws_ok(
  $$ select public.complete_onboarding(p_start_level => 'easy', p_new_to_chess => true) $$,
  '22023', 'invalid_arguments', 'only a beginner can be new to chess'
);

-- App Store 1.0 and every other level: two named arguments, as before.
select is(
  (select r -> 'rating' ->> 'rating' from public.complete_onboarding(p_start_level => 'beginner', p_display_name => 'Old App') r),
  '800', 'the old call: a beginner starts at 800'
);
select pg_temp.act_as(pg_temp.player(3));
select is((public.complete_onboarding('easy') -> 'rating' ->> 'rating'), '1100', 'easy starts at 1100');
select pg_temp.act_as(pg_temp.player(4));
select is((public.complete_onboarding('medium', null, null) -> 'rating' ->> 'rating'), '1400', 'medium starts at 1400');
select pg_temp.act_as(pg_temp.player(5));
select is((public.complete_onboarding('hard', null, false) -> 'rating' ->> 'rating'), '1700', 'hard starts at 1700');
select pg_temp.act_as(pg_temp.player(6));
select is((public.complete_onboarding('expert') -> 'rating' ->> 'rating'), '2000', 'expert starts at 2000');

reset role;
select is(
  (select count(*)::int from pg_proc where proname = 'complete_onboarding' and pronamespace = 'public'::regnamespace),
  1, 'one complete_onboarding, so no call is ambiguous'
);

-- The first real puzzle after the lessons: the beginners' rule (specs/037-first-open).
select pg_temp.act_as(pg_temp.player(1));
select public.start_puzzle_attempt(pg_temp.first_step());
select ok(
  (select p.rating between 600 and 700 and private.player_move_count(ms.moves) = 1
     and exists (select 1 from public.puzzle_themes pt join public.themes t on t.id = pt.theme_id where pt.puzzle_id = p.id and t.slug = 'checkmate')
     from public.puzzle_attempts a
     join public.puzzles p on p.id = a.puzzle_id
     join public.move_sequences ms on ms.id = p.move_sequence_id
    where a.user_id = pg_temp.player(1)),
  'a player new to chess starts with a mate in one like every beginner'
);

-- -----------------------------------------------------------------------------
-- How it ended
-- -----------------------------------------------------------------------------
create function pg_temp.everything(p_user uuid)
returns text
language sql
as $$
  select concat_ws(' | ',
    (select coalesce(sum(amount), 0) from public.currency_ledger where user_id = p_user),
    (select count(*) from public.currency_ledger where user_id = p_user),
    (select to_jsonb(r) from public.player_ratings r where r.user_id = p_user),
    (select to_jsonb(s) from public.player_streaks s where s.user_id = p_user),
    (select to_jsonb(p) from public.profiles p where p.id = p_user),
    (select count(*) from public.player_progress where user_id = p_user),
    (select count(*) from public.puzzle_attempts where user_id = p_user),
    (select count(*) from public.player_section_state where user_id = p_user),
    (select count(*) from public.player_achievements where user_id = p_user)
  );
$$;
create temp table before as select pg_temp.everything(pg_temp.player(1)) as state;

set local role authenticated;
select pg_temp.act_as(pg_temp.player(1));
select is((select count(*)::int from public.player_basics), 0, 'nothing is recorded before it is over');
select is(public.record_basics('skipped'), 'skipped'::public.basics_status, 'skipped');
select is(public.record_basics('finished'), 'finished'::public.basics_status, 'finished after all');
select is(public.record_basics('skipped'), 'finished'::public.basics_status, 'a late "skipped" from another phone does not undo it');
select is(public.record_basics('finished'), 'finished'::public.basics_status, 'sent twice: still finished');
select is((select count(*)::int from public.player_basics), 1, 'one row per player');
select throws_ok($$ select public.record_basics(null) $$, '22023', 'invalid_arguments', 'a status is needed');
select throws_ok($$ select public.record_basics('started') $$, '22P02', null, 'only finished and skipped exist');

-- Clients write only through the function, and see only their own.
select throws_ok(
  $$ insert into public.player_basics (user_id, status) values (pg_temp.player(1), 'finished') $$,
  '42501', null, 'no direct insert'
);
select throws_ok($$ update public.player_basics set status = 'skipped' $$, '42501', null, 'no direct update');
select throws_ok($$ delete from public.player_basics $$, '42501', null, 'no direct delete');
select pg_temp.act_as(pg_temp.player(2));
select is((select count(*)::int from public.player_basics), 0, 'another player''s row cannot be read');

set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok($$ select public.record_basics('finished') $$, '42501', null, 'anon cannot report');
select throws_ok($$ select * from public.player_basics $$, '42501', null, 'anon cannot read');
reset role;

select is(
  pg_temp.everything(pg_temp.player(1)),
  (select state from before),
  'brushes, rating, streaks, title and progress are as they were'
);

select pg_temp.act_as(null);
select throws_ok($$ select public.record_basics('finished') $$, '28000', 'not_authenticated', 'a user is needed');

-- -----------------------------------------------------------------------------
-- Deleting the account
-- -----------------------------------------------------------------------------
delete from auth.users where id = pg_temp.player(1);
select is((select count(*)::int from public.player_basics where user_id = pg_temp.player(1)), 0, 'the record goes with the account');

select * from finish();
rollback;
