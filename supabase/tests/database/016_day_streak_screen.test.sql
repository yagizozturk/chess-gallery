begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role)
values ('16161616-1616-4016-8016-161616161616', 'dara@test.local', 'authenticated', 'authenticated');

create function pg_temp.first_chapter(p_order int) returns uuid language sql as $$
  select c.id from public.chapters c join public.sections s on s.id = c.section_id
  where s.order_index = 1 and c.order_index = p_order
$$;
create function pg_temp.play(p_chapter uuid, p_status public.attempt_status) returns jsonb language plpgsql as $$
declare
  v record;
  n int;
begin
  select * into v from public.start_puzzle_attempt(p_chapter);
  n := (array_length(regexp_split_to_array(v.moves, ' '), 1) + 1) / 2;
  return public.save_puzzle_attempt(v.attempt_id, p_status, 0, n, 0, 0, n);
end;
$$;
create function pg_temp.today_index() returns int language sql as $$
  select (now() at time zone 'Europe/Istanbul')::date - date_trunc('week', (now() at time zone 'Europe/Istanbul')::date)::date
$$;

create temp table t (k text primary key, v jsonb);
grant all on t to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub": "16161616-1616-4016-8016-161616161616", "role": "authenticated"}';
select public.complete_onboarding('easy');

insert into t values ('abandoned', pg_temp.play(pg_temp.first_chapter(1), 'abandoned'));
insert into t values ('first', pg_temp.play(pg_temp.first_chapter(1), 'completed'));
insert into t values ('second', pg_temp.play(pg_temp.first_chapter(2), 'completed'));
reset role;

select is((select v -> 'day_streak' from t where k = 'abandoned'), 'null'::jsonb, 'no day streak on a save that is not a solve');
select is((select (v -> 'day_streak' ->> 'count')::int from t where k = 'first'), 1, 'the first solve: a one-day streak');
select is((select (v -> 'day_streak' ->> 'first_today')::boolean from t where k = 'first'), true, 'the first solve of the day');
select is((select (v -> 'day_streak' ->> 'first_today')::boolean from t where k = 'second'), false, 'the second solve of the day is not');
select is((select (v -> 'day_streak' ->> 'today')::int from t where k = 'first'), pg_temp.today_index(), 'today: 0 on Monday to 6 on Sunday');
select is((select jsonb_array_length(v -> 'day_streak' -> 'week') from t where k = 'first'), 7, 'a week of seven days');
select is(
  (select v -> 'day_streak' -> 'week' -> pg_temp.today_index() from t where k = 'first'),
  'true'::jsonb, 'today is solved'
);
select is(
  (select count(*)::int from t, jsonb_array_elements(v -> 'day_streak' -> 'week') e where k = 'first' and e = 'true'::jsonb),
  1, 'only today is solved'
);

-- Yesterday's solve: the streak grows, and yesterday is ticked when it is in this week.
update public.puzzle_attempts set finished_at = now() - interval '1 day'
where user_id = '16161616-1616-4016-8016-161616161616' and status = 'completed';

set local role authenticated;
set local request.jwt.claims = '{"sub": "16161616-1616-4016-8016-161616161616", "role": "authenticated"}';
insert into t values ('next_day', pg_temp.play(pg_temp.first_chapter(3), 'completed'));
reset role;

select is((select (v -> 'day_streak' ->> 'count')::int from t where k = 'next_day'), 2, 'yesterday and today: 2');
select is((select (v -> 'day_streak' ->> 'first_today')::boolean from t where k = 'next_day'), true, 'yesterday''s solves do not count as today''s');
select is(
  (select count(*)::int from t, jsonb_array_elements(v -> 'day_streak' -> 'week') e where k = 'next_day' and e = 'true'::jsonb),
  case when pg_temp.today_index() = 0 then 1 else 2 end, 'yesterday ticked, unless it was last week'
);

select * from finish();
rollback;
