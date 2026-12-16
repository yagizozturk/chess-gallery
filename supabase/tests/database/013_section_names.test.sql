-- Section names (20261216130000). Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role)
values ('13131313-1313-4313-8313-131313131313', 'names@test.local', 'authenticated', 'authenticated');

-- Names synced to the local stack would clash (rolled back at the end).
delete from public.section_names;

-- The two seed sections: 101 gets English and Turkish, 102 none.
insert into public.section_names (section_id, locale, name) values
  ('00000000-0000-4000-8000-000000000101', 'en', 'The Grand Gallery'),
  ('00000000-0000-4000-8000-000000000101', 'tr', 'Büyük Galeri');

select throws_ok(
  $$insert into public.section_names (section_id, locale, name) values ('00000000-0000-4000-8000-000000000102', 'en', '  ')$$,
  '23514', null, 'a name is not blank'
);
select throws_ok(
  $$insert into public.section_names (section_id, locale, name) values ('00000000-0000-4000-8000-000000000101', 'en', 'Again')$$,
  '23505', null, 'one name per section and language'
);

set local role authenticated;
set local request.jwt.claims = '{"sub": "13131313-1313-4313-8313-131313131313", "role": "authenticated"}';
select public.complete_onboarding('easy');

create function pg_temp.name(p_section text, p_locale text) returns text language sql as $$
  select s ->> 'name' from jsonb_array_elements(public.get_journey(p_locale) -> 'sections') s
  where s ->> 'section_id' = p_section
$$;

select is(pg_temp.name('00000000-0000-4000-8000-000000000101', 'en'), 'The Grand Gallery', 'English name');
select is(pg_temp.name('00000000-0000-4000-8000-000000000101', 'tr'), 'Büyük Galeri', 'Turkish name');
select is(pg_temp.name('00000000-0000-4000-8000-000000000101', 'tr-TR'), 'Büyük Galeri', 'a regional locale takes its language');
select is(pg_temp.name('00000000-0000-4000-8000-000000000101', 'de'), 'The Grand Gallery', 'another language falls back to English');
select is(pg_temp.name('00000000-0000-4000-8000-000000000102', 'en'), null, 'a section without a name: null');
select throws_ok($$ select name from public.section_names $$, '42501', null, 'the client cannot read the table');

select * from finish();
rollback;
