begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role)
values ('88888888-8888-4888-8888-888888888888', 'deco@test.local', 'authenticated', 'authenticated');

-- The two seed sections: 3x3 (101) and 4x4 (102).
insert into public.section_decorations (section_id, bend, kind, storage_path) values
  ('00000000-0000-4000-8000-000000000101', 1, 'image', '00000000-0000-4000-8000-000000000101/1-b.png'),
  ('00000000-0000-4000-8000-000000000101', 0, 'lottie', '00000000-0000-4000-8000-000000000101/0-a.json');

select ok(
  (select public from storage.buckets where id = 'decorations'),
  'the decorations bucket is public'
);
select throws_ok(
  $$insert into public.section_decorations (section_id, bend, kind, storage_path)
    values ('00000000-0000-4000-8000-000000000101', 0, 'image', 'x.png')$$,
  '23505', null, 'one decoration per bend'
);
select throws_ok(
  $$insert into public.section_decorations (section_id, bend, kind, storage_path)
    values ('00000000-0000-4000-8000-000000000102', -1, 'image', 'x.png')$$,
  '23514', null, 'bends start at 0'
);

set local role authenticated;
set local request.jwt.claims = '{"sub": "88888888-8888-4888-8888-888888888888", "role": "authenticated"}';
select public.complete_onboarding('easy');

create function pg_temp.decorations(p_section text) returns jsonb language sql as $$
  select s -> 'decorations' from jsonb_array_elements(public.get_journey() -> 'sections') s
  where s ->> 'section_id' = p_section
$$;

select is(
  pg_temp.decorations('00000000-0000-4000-8000-000000000101'),
  '[{"bend": 0, "kind": "lottie", "path": "00000000-0000-4000-8000-000000000101/0-a.json"},
    {"bend": 1, "kind": "image", "path": "00000000-0000-4000-8000-000000000101/1-b.png"}]'::jsonb,
  'get_journey gives a section''s decorations by bend'
);
select is(
  pg_temp.decorations('00000000-0000-4000-8000-000000000102'),
  '[]'::jsonb,
  'a section without decorations gives an empty list (it is locked, too)'
);
select throws_ok(
  $$select * from public.section_decorations$$,
  '42501', null, 'players cannot read the table directly'
);
select throws_ok(
  $$insert into public.section_decorations (section_id, bend, kind, storage_path)
    values ('00000000-0000-4000-8000-000000000102', 0, 'image', 'x.png')$$,
  '42501', null, 'players cannot write it'
);

select * from finish();
rollback;
