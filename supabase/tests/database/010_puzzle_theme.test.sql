begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role)
values ('10101010-1010-4010-8010-101010101010', 'theo@test.local', 'authenticated', 'authenticated');

create temp table t (k text primary key, v jsonb);
grant all on t to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub": "10101010-1010-4010-8010-101010101010", "role": "authenticated"}';
select public.complete_onboarding('easy');

insert into t select 'p', to_jsonb(x) from public.start_puzzle_attempt((
  select c.id from public.chapters c join public.sections s on s.id = c.section_id
  where s.order_index = 1 and c.order_index = 1
)) x;

reset role;

-- The heaviest theme, ties broken by slug.
select is(
  (select v ->> 'theme_slug' from t where k = 'p'),
  (select th.slug from public.puzzle_themes pt join public.themes th on th.id = pt.theme_id
   where pt.puzzle_id = (select (v ->> 'puzzle_id')::uuid from t where k = 'p')
   order by pt.weight desc, th.slug limit 1),
  'theme_slug is the heaviest theme'
);
select is(
  (select v ->> 'theme_title' from t where k = 'p'),
  (select title from public.themes where slug = (select v ->> 'theme_slug' from t where k = 'p')),
  'theme_title is that theme''s title'
);

-- A heavier theme wins on the next start.
insert into public.puzzle_themes (puzzle_id, theme_id, weight)
select (select (v ->> 'puzzle_id')::uuid from t where k = 'p'), th.id, 10
from public.themes th
where th.slug = 'zugzwang'
on conflict (puzzle_id, theme_id) do update set weight = 10;
update public.puzzle_themes set weight = least(weight, 9)
where puzzle_id = (select (v ->> 'puzzle_id')::uuid from t where k = 'p')
  and theme_id <> (select id from public.themes where slug = 'zugzwang');

set local role authenticated;
set local request.jwt.claims = '{"sub": "10101010-1010-4010-8010-101010101010", "role": "authenticated"}';
insert into t select 'p2', to_jsonb(x) from public.start_puzzle_attempt((
  select c.id from public.chapters c join public.sections s on s.id = c.section_id
  where s.order_index = 1 and c.order_index = 1
)) x;
select is((select v ->> 'theme_slug' from t where k = 'p2'), 'zugzwang', 'the heaviest weight wins');

-- No theme: both null.
reset role;
delete from public.puzzle_themes where puzzle_id = (select (v ->> 'puzzle_id')::uuid from t where k = 'p');
set local role authenticated;
set local request.jwt.claims = '{"sub": "10101010-1010-4010-8010-101010101010", "role": "authenticated"}';
insert into t select 'p3', to_jsonb(x) from public.start_puzzle_attempt((
  select c.id from public.chapters c join public.sections s on s.id = c.section_id
  where s.order_index = 1 and c.order_index = 1
)) x;
select is((select v ->> 'theme_slug' from t where k = 'p3'), null, 'no theme: null slug');
select is((select v ->> 'theme_title' from t where k = 'p3'), null, 'no theme: null title');

-- Still only for signed-in users.
reset role;
set local role anon;
select throws_ok(
  $$ select * from public.start_puzzle_attempt(gen_random_uuid()) $$,
  '42501', null, 'anon cannot start an attempt'
);

reset role;
select * from finish();
rollback;
