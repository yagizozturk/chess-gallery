-- Painting descriptions (20261217140000). Run with: npx supabase test db   (needs the seed)
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role)
values ('17171717-1717-4717-8717-171717171717', 'about@test.local', 'authenticated', 'authenticated');

-- Descriptions synced to the local stack would clash (rolled back at the end).
delete from public.painting_descriptions;

-- Section 101 shows painting 001 (English and Turkish), 102 shows 002 (none).
insert into public.painting_descriptions (painting_id, locale, description) values
  ('00000000-0000-4000-8000-000000000001', 'en', 'About the girl.'),
  ('00000000-0000-4000-8000-000000000001', 'tr', 'Kız hakkında.');

select throws_ok(
  $$insert into public.painting_descriptions values ('00000000-0000-4000-8000-000000000002', 'en', '  ')$$,
  '23514', null, 'a description is not blank'
);
select throws_ok(
  $$insert into public.painting_descriptions values ('00000000-0000-4000-8000-000000000001', 'en', 'Again')$$,
  '23505', null, 'one description per painting and language'
);

select is(private.painting_description('00000000-0000-4000-8000-000000000001', 'tr-TR'), 'Kız hakkında.', 'a regional locale takes its language');
select is(private.painting_description('00000000-0000-4000-8000-000000000001', 'de'), 'About the girl.', 'another language falls back to English');
select is(private.painting_description('00000000-0000-4000-8000-000000000002', 'en'), null, 'no description: null');

create temp table t (k text primary key, v jsonb);
grant all on t to authenticated;
insert into t
select 'ch' || c.order_index, to_jsonb(c.id)
from public.chapters c
where c.section_id = '00000000-0000-4000-8000-000000000101';

create function pg_temp.ch(p_key text) returns uuid language sql as $$ select (v #>> '{}')::uuid from t where k = p_key $$;
create function pg_temp.solve(p_chapter uuid) returns jsonb language plpgsql as $$
declare
  v record;
  n int;
begin
  select * into v from public.start_puzzle_attempt(p_chapter);
  n := (array_length(regexp_split_to_array(v.moves, ' '), 1) + 1) / 2;
  return public.save_puzzle_attempt(v.attempt_id, 'completed', 0, n, 0, 0, n);
end;
$$;
create function pg_temp.painting(p_section text, p_locale text) returns jsonb language sql as $$
  select s -> 'painting' from jsonb_array_elements(public.get_journey(p_locale) -> 'sections') s
  where s ->> 'section_id' = p_section
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub": "17171717-1717-4717-8717-171717171717", "role": "authenticated"}';
select throws_ok($$ select description from public.painting_descriptions $$, '42501', null, 'the client cannot read the table');
select public.complete_onboarding('easy');

select is(pg_temp.painting('00000000-0000-4000-8000-000000000101', 'en') ? 'description', false, 'unrevealed: no description');

select pg_temp.solve(pg_temp.ch('ch1'));
insert into t select 'g', public.guess_painting('00000000-0000-4000-8000-000000000101', 'Girl with a Pearl Earring', 'tr');
select is((select (v ->> 'is_correct')::boolean from t where k = 'g'), true, 'correct guess');
select is((select v -> 'painting' ->> 'description' from t where k = 'g'), 'Kız hakkında.', 'guess result: description in the guesser''s language');

select is(pg_temp.painting('00000000-0000-4000-8000-000000000101', 'tr') ->> 'description', 'Kız hakkında.', 'revealed: Turkish description');
select is(pg_temp.painting('00000000-0000-4000-8000-000000000101', 'en') ->> 'description', 'About the girl.', 'revealed: English description');
select is(pg_temp.painting('00000000-0000-4000-8000-000000000101', 'tr') ->> 'title', 'İnci Küpeli Kız', 'title still localized');

select * from finish();
rollback;
