-- Map figures (20261216140000). Run with: npx supabase test db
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

insert into public.map_figures (storage_path, kind) values
  ('figures/walk-0123456789.png', 'image'),
  ('figures/alarm-abcdefabcd.png', 'image');

set local role authenticated;
set local request.jwt.claims = '{"sub": "14141414-1414-4414-8414-141414141414", "role": "authenticated"}';
select public.complete_onboarding('easy');

select is(
  public.get_journey('en') -> 'figures',
  '[{"kind": "image", "path": "figures/alarm-abcdefabcd.png"}, {"kind": "image", "path": "figures/walk-0123456789.png"}]'::jsonb,
  'get_journey lists the figures by path'
);
select ok(jsonb_array_length(public.get_journey('en') -> 'sections') > 0, 'the sections are still there');
select throws_ok($$ select storage_path from public.map_figures $$, '42501', null, 'the client cannot read the table');

reset role;
delete from public.map_figures;
set local role authenticated;
select is(public.get_journey('en') -> 'figures', '[]'::jsonb, 'no figures: an empty list');

select * from finish();
rollback;
