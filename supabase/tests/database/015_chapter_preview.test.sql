begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role)
values ('15151515-1515-4015-8015-151515151515', 'pia@test.local', 'authenticated', 'authenticated');

create temp table t (k text primary key, v jsonb);
grant all on t to authenticated;

create temp table ch as
select c.id from public.chapters c join public.sections s on s.id = c.section_id
where s.order_index = 1 and c.order_index = 1;
grant select on ch to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub": "15151515-1515-4015-8015-151515151515", "role": "authenticated"}';
select public.complete_onboarding('easy');

insert into t select 'preview', to_jsonb(x) from public.get_chapter_preview((select id from ch)) x;
insert into t select 'again', to_jsonb(x) from public.get_chapter_preview((select id from ch)) x;

reset role;

select is(
  (select count(*)::int from public.puzzle_attempts where user_id = '15151515-1515-4015-8015-151515151515'),
  1, 'the preview assigns one attempt, and a second preview reuses it'
);
select is(
  (select started_at from public.puzzle_attempts where user_id = '15151515-1515-4015-8015-151515151515'),
  null, 'the preview does not start the clock'
);
select is((select v from t where k = 'again'), (select v from t where k = 'preview'), 'the same puzzle twice');
select ok((select v ? 'puzzle_rating' and v ? 'theme_slug' and v ? 'theme_title' from t where k = 'preview'), 'rating and theme');
select ok(not (select v ? 'moves' from t where k = 'preview'), 'no moves in the preview');

-- Start plays the previewed puzzle.
set local role authenticated;
set local request.jwt.claims = '{"sub": "15151515-1515-4015-8015-151515151515", "role": "authenticated"}';
insert into t select 'start', to_jsonb(x) from public.start_puzzle_attempt((select id from ch)) x;
reset role;

select is((select (v ->> 'puzzle_rating')::int from t where k = 'start'), (select (v ->> 'puzzle_rating')::int from t where k = 'preview'), 'start: the same rating');
select is((select v ->> 'theme_slug' from t where k = 'start'), (select v ->> 'theme_slug' from t where k = 'preview'), 'start: the same theme');
select is(
  (select count(*)::int from public.puzzle_attempts where user_id = '15151515-1515-4015-8015-151515151515'),
  1, 'start reuses the previewed attempt'
);
select isnt(
  (select started_at from public.puzzle_attempts where user_id = '15151515-1515-4015-8015-151515151515'),
  null, 'start starts the clock'
);

-- A locked step has no preview.
set local role authenticated;
set local request.jwt.claims = '{"sub": "15151515-1515-4015-8015-151515151515", "role": "authenticated"}';
select throws_ok(
  $$ select * from public.get_chapter_preview((
       select c.id from public.chapters c join public.sections s on s.id = c.section_id
       where s.order_index = 1 and c.order_index = 3)) $$,
  '55000', 'chapter_locked', 'a locked step cannot be previewed'
);

reset role;
set local role anon;
select throws_ok(
  $$ select * from public.get_chapter_preview(gen_random_uuid()) $$,
  '42501', null, 'anon cannot preview'
);

reset role;
select * from finish();
rollback;
