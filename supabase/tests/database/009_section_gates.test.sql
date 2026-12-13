begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role)
values ('99999999-9999-4999-8999-999999999999', 'gate@test.local', 'authenticated', 'authenticated');

-- Gates uploaded to the local stack with gate:set would clash (rolled back at the end).
delete from public.section_gates;

-- The two seed sections: 3x3 (101) and 4x4 (102). Only 101 gets a gate.
insert into public.section_gates (section_id, kind, storage_path, aspect) values
  ('00000000-0000-4000-8000-000000000101', 'image', '00000000-0000-4000-8000-000000000101/gate-a.png', 0.35);

select throws_ok(
  $$insert into public.section_gates (section_id, kind, storage_path, aspect)
    values ('00000000-0000-4000-8000-000000000101', 'lottie', 'x.json', 0.5)$$,
  '23505', null, 'one gate per section'
);
select throws_ok(
  $$insert into public.section_gates (section_id, kind, storage_path, aspect)
    values ('00000000-0000-4000-8000-000000000102', 'image', 'x.png', 0)$$,
  '23514', null, 'a gate has a height'
);

set local role authenticated;
set local request.jwt.claims = '{"sub": "99999999-9999-4999-8999-999999999999", "role": "authenticated"}';
select public.complete_onboarding('easy');

create function pg_temp.gate(p_section text) returns jsonb language sql as $$
  select s -> 'gate' from jsonb_array_elements(public.get_journey() -> 'sections') s
  where s ->> 'section_id' = p_section
$$;

select is(
  pg_temp.gate('00000000-0000-4000-8000-000000000101'),
  '{"kind": "image", "path": "00000000-0000-4000-8000-000000000101/gate-a.png", "aspect": 0.35}'::jsonb,
  'get_journey gives a section''s gate'
);
select is(
  pg_temp.gate('00000000-0000-4000-8000-000000000102'),
  'null'::jsonb,
  'a section without a gate gives null'
);
select ok(
  (select bool_and(s ? 'decorations') from jsonb_array_elements(public.get_journey() -> 'sections') s),
  'decorations are still there'
);
select throws_ok(
  $$select * from public.section_gates$$,
  '42501', null, 'players cannot read the table directly'
);
select throws_ok(
  $$insert into public.section_gates (section_id, kind, storage_path, aspect)
    values ('00000000-0000-4000-8000-000000000102', 'image', 'x.png', 1)$$,
  '42501', null, 'players cannot write it'
);

select * from finish();
rollback;
