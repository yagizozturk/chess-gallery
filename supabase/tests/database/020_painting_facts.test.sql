-- Painting facts (20261222120000, specs/032-painting-screens). Run with: npx supabase test db   (needs the seed)
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role)
values ('20202020-2020-4020-8020-202020202020', 'facts@test.local', 'authenticated', 'authenticated');

-- Facts and descriptions synced to the local stack would clash (rolled back at the end).
delete from public.painting_facts;
delete from public.painting_descriptions;

-- Section 101 shows painting 001: two English facts, three Turkish, and a description.
-- Section 102 shows 002: one German fact only.
insert into public.painting_facts (painting_id, locale, position, heading, body) values
  ('00000000-0000-4000-8000-000000000001', 'en', 2, 'A trick of light', 'A few touches of light make the pearl.'),
  ('00000000-0000-4000-8000-000000000001', 'en', 1, 'Who was she?', 'Nobody knows: it is a study of a face.'),
  ('00000000-0000-4000-8000-000000000001', 'tr', 1, 'Kimdi bu kız?', 'Bilinmiyor: bir yüz çalışması.'),
  ('00000000-0000-4000-8000-000000000001', 'tr', 2, 'Işık oyunu', 'Birkaç ışık lekesi inciyi yapar.'),
  ('00000000-0000-4000-8000-000000000001', 'tr', 3, 'Mavi sarık', 'Pahalı bir maviyle boyandı.'),
  ('00000000-0000-4000-8000-000000000002', 'de', 1, 'Eine Nacht', 'Ein Satz.');
insert into public.painting_descriptions (painting_id, locale, description) values
  ('00000000-0000-4000-8000-000000000001', 'en', 'About the girl.');

-- The limits.
select lives_ok(
  $$insert into public.painting_facts values ('00000000-0000-4000-8000-000000000002', 'en', 1, repeat('h', 28), repeat('b', 110))$$,
  '28-character heading and 110-character body fit'
);
select throws_ok(
  $$insert into public.painting_facts values ('00000000-0000-4000-8000-000000000002', 'en', 2, repeat('h', 29), 'Body.')$$,
  '23514', null, 'a heading is at most 28 characters'
);
select throws_ok(
  $$insert into public.painting_facts values ('00000000-0000-4000-8000-000000000002', 'en', 2, 'Heading', repeat('b', 111))$$,
  '23514', null, 'a body is at most 110 characters'
);
select throws_ok(
  $$insert into public.painting_facts values ('00000000-0000-4000-8000-000000000002', 'en', 2, ' ', 'Body.')$$,
  '23514', null, 'a heading is not blank'
);
select throws_ok(
  $$insert into public.painting_facts values ('00000000-0000-4000-8000-000000000002', 'en', 2, 'Heading', '  ')$$,
  '23514', null, 'a body is not blank'
);
select throws_ok(
  $$insert into public.painting_facts values ('00000000-0000-4000-8000-000000000002', 'en', 4, 'Heading', 'Body.')$$,
  '23514', null, 'at most three facts: no position 4'
);
select throws_ok(
  $$insert into public.painting_facts values ('00000000-0000-4000-8000-000000000002', 'en', 0, 'Heading', 'Body.')$$,
  '23514', null, 'positions start at 1'
);
select throws_ok(
  $$insert into public.painting_facts values ('00000000-0000-4000-8000-000000000001', 'en', 1, 'Again', 'Body.')$$,
  '23505', null, 'one fact per painting, language and position'
);
select throws_ok(
  $$insert into public.painting_facts values ('00000000-0000-4000-8000-000000000001', 'english', 3, 'Heading', 'Body.')$$,
  '23514', null, 'a locale is a language code'
);
delete from public.painting_facts where painting_id = '00000000-0000-4000-8000-000000000002' and locale = 'en';

-- The kind (20261222130000): one of four, or none.
update public.painting_facts set kind = 'look'
where painting_id = '00000000-0000-4000-8000-000000000001' and locale = 'en' and position = 2;
select throws_ok(
  $$update public.painting_facts set kind = 'trivia' where locale = 'tr' and position = 1$$,
  '23514', null, 'a kind is look, story, technique or matters'
);
select lives_ok(
  $$update public.painting_facts set kind = 'matters' where painting_id = '00000000-0000-4000-8000-000000000001' and locale = 'tr' and position = 3$$,
  'matters is a kind'
);

-- The language: the locale, its language, else English; never mixed; in order.
select is(
  private.painting_facts('00000000-0000-4000-8000-000000000001', 'tr-TR') -> 0 ->> 'heading', 'Kimdi bu kız?',
  'a regional locale takes its language'
);
select is(jsonb_array_length(private.painting_facts('00000000-0000-4000-8000-000000000001', 'tr')), 3, 'every fact of the language');
select is(
  private.painting_facts('00000000-0000-4000-8000-000000000001', 'fr'),
  '[{"heading": "Who was she?", "body": "Nobody knows: it is a study of a face.", "kind": null}, {"heading": "A trick of light", "body": "A few touches of light make the pearl.", "kind": "look"}]'::jsonb,
  'another language falls back to English, in position order: heading, body and kind'
);
select is(private.painting_facts('00000000-0000-4000-8000-000000000002', 'en'), null, 'no fact in the language or English: null');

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
set local request.jwt.claims = '{"sub": "20202020-2020-4020-8020-202020202020", "role": "authenticated"}';
select throws_ok($$ select heading from public.painting_facts $$, '42501', null, 'the client cannot read the table');
select throws_ok($$ select private.painting_facts('00000000-0000-4000-8000-000000000001', 'en') $$, '42501', null, 'nor the function');
select public.complete_onboarding('easy');

select is(pg_temp.painting('00000000-0000-4000-8000-000000000101', 'en') ? 'facts', false, 'unrevealed: no facts');
select is(pg_temp.painting('00000000-0000-4000-8000-000000000101', 'tr') ? 'facts', false, 'unrevealed: no facts in any language');

-- One tile open: still unrevealed. The offline pack carries no facts either.
select pg_temp.solve(pg_temp.ch('ch1'));
select is(pg_temp.painting('00000000-0000-4000-8000-000000000101', 'en') ? 'facts', false, 'a tile open: still no facts');
select is(public.get_offline_pack()::text ~ '(heading|facts)', false, 'the offline pack carries no facts');

-- A wrong guess gives nothing away.
insert into t select 'wrong', public.guess_painting('00000000-0000-4000-8000-000000000101', 'Mona Lisa', 'tr');
select is((select v -> 'painting' from t where k = 'wrong') ? 'facts', false, 'wrong guess: no facts');

insert into t select 'g', public.guess_painting('00000000-0000-4000-8000-000000000101', 'Girl with a Pearl Earring', 'tr');
select is((select (v ->> 'is_correct')::boolean from t where k = 'g'), true, 'correct guess');
select is(
  (select jsonb_array_length(v -> 'painting' -> 'facts') from t where k = 'g'), 3,
  'guess result: the facts in the guesser''s language'
);

select is(pg_temp.painting('00000000-0000-4000-8000-000000000101', 'tr') -> 'facts' -> 2 ->> 'heading', 'Mavi sarık', 'revealed: Turkish facts in order');
select is(pg_temp.painting('00000000-0000-4000-8000-000000000101', 'tr') -> 'facts' -> 2 ->> 'kind', 'matters', 'revealed: with their kind');
select is(pg_temp.painting('00000000-0000-4000-8000-000000000101', 'en') -> 'facts' -> 1 ->> 'body', 'A few touches of light make the pearl.', 'revealed: English facts');
select is(jsonb_array_length(pg_temp.painting('00000000-0000-4000-8000-000000000101', 'de') -> 'facts'), 2, 'revealed: another language gets English');

-- Nothing the app in the stores reads changed.
select is(pg_temp.painting('00000000-0000-4000-8000-000000000101', 'tr') ->> 'description', 'About the girl.', 'description still there (English fallback)');
select is(pg_temp.painting('00000000-0000-4000-8000-000000000101', 'tr') ->> 'title', 'İnci Küpeli Kız', 'title still localized');
select ok(
  pg_temp.painting('00000000-0000-4000-8000-000000000101', 'en') ?& array['id', 'width', 'height', 'title', 'artist', 'year', 'museum', 'description', 'full_image_url'],
  'every field of the painting is still there'
);

select * from finish();
rollback;
