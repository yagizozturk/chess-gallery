-- Map figures (20261216140000, sides 20261222140000, exclusions 20261222150000). Run with: npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role)
values ('14141414-1414-4414-8414-141414141414', 'figures@test.local', 'authenticated', 'authenticated');

-- Figures synced to the local stack would clash (rolled back at the end).
delete from public.map_figures;

select throws_ok(
  $$insert into public.map_figures (storage_path, kind) values ('elsewhere/a.png', 'image')$$,
  '23514', null, 'a figure lives under figures/'
);

select throws_ok(
  $$insert into public.map_figures (storage_path, kind, side) values ('figures/a.png', 'image', 'up')$$,
  '23514', null, 'a figure stands left, right or on any side'
);

select throws_ok(
  $$insert into public.map_figures (storage_path, kind, aspect) values ('figures/a.png', 'image', 0)$$,
  '23514', null, 'a figure has a height'
);

insert into public.map_figures (storage_path, kind, side, aspect) values
  ('figures/walk-0123456789.png', 'image', 'left', 0.5);
insert into public.map_figures (storage_path, kind) values
  ('figures/alarm-abcdefabcd.png', 'image');

set local role authenticated;
set local request.jwt.claims = '{"sub": "14141414-1414-4414-8414-141414141414", "role": "authenticated"}';
select public.complete_onboarding('easy');

select is(
  public.get_journey('en') -> 'figures',
  '[{"kind": "image", "path": "figures/alarm-abcdefabcd.png", "side": "any", "aspect": 1, "not_in_sections": []}, {"kind": "image", "path": "figures/walk-0123456789.png", "side": "left", "aspect": 0.5, "not_in_sections": []}]'::jsonb,
  'get_journey lists the figures by path, with side and aspect (any and square when not given)'
);
select ok(jsonb_array_length(public.get_journey('en') -> 'sections') > 0, 'the sections are still there');

reset role;
update public.map_figures
set not_with_paintings = array[(select painting_id from public.sections order by order_index limit 1)]
where storage_path = 'figures/walk-0123456789.png';
set local role authenticated;
select is(
  (select f -> 'not_in_sections' from jsonb_array_elements(public.get_journey('en') -> 'figures') f where f ->> 'path' = 'figures/walk-0123456789.png'),
  jsonb_build_array((public.get_journey('en') -> 'sections' -> 0 ->> 'section_id')),
  'a figure kept away from a painting names the sections showing it'
);
select throws_ok($$ select storage_path from public.map_figures $$, '42501', null, 'the client cannot read the table');

reset role;
delete from public.map_figures;
set local role authenticated;
select is(public.get_journey('en') -> 'figures', '[]'::jsonb, 'no figures: an empty list');

select * from finish();
rollback;
