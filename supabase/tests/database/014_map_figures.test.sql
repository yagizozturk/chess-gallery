-- Map figures (20261216140000, sides 20261222140000, exclusions 20261222150000, shapes 20261222160000, skies 20261222170000). Run with: npx supabase test db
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

select throws_ok(
  $$insert into public.map_figures (storage_path, kind, shape) values ('figures/a.png', 'image', '01/2')$$,
  '23514', null, 'a shape is rows of 0 and 1'
);

select throws_ok(
  $$insert into public.map_figures (storage_path, kind, role) values ('figures/a.png', 'image', 'cloud')$$,
  '23514', null, 'a figure is a figure or a sky'
);

insert into public.map_figures (storage_path, kind, side, aspect, shape) values
  ('figures/walk-0123456789.png', 'image', 'left', 0.5, '01/11');
insert into public.map_figures (storage_path, kind) values
  ('figures/alarm-abcdefabcd.png', 'image');
insert into public.map_figures (storage_path, kind, aspect, shape, role) values
  ('figures/sky/moon-0123456789.png', 'image', 0.75, '10/01', 'sky');

set local role authenticated;
set local request.jwt.claims = '{"sub": "14141414-1414-4414-8414-141414141414", "role": "authenticated"}';
select public.complete_onboarding('easy');

select is(
  public.get_journey('en') -> 'figures',
  '[{"kind": "image", "path": "figures/alarm-abcdefabcd.png", "side": "any", "aspect": 1, "shape": null, "not_in_sections": []}, {"kind": "image", "path": "figures/walk-0123456789.png", "side": "left", "aspect": 0.5, "shape": "01/11", "not_in_sections": []}]'::jsonb,
  'get_journey lists the figures by path, with side, aspect and shape (any, square and the whole box when not given), not the skies'
);
select is(
  public.get_journey('en') -> 'skies',
  '[{"kind": "image", "path": "figures/sky/moon-0123456789.png", "side": "any", "aspect": 0.75, "shape": "10/01", "not_in_sections": []}]'::jsonb,
  'get_journey lists the skies apart'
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
select is(public.get_journey('en') -> 'skies', '[]'::jsonb, 'no skies: an empty list');

select * from finish();
rollback;
