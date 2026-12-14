-- Unique display names, default name at onboarding, set_display_name (specs/016-default-name).
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, raw_user_meta_data, aud, role)
values
  ('16161616-1616-4016-8016-000000000001', 'ada@test.local', '{}', 'authenticated', 'authenticated'),
  ('16161616-1616-4016-8016-000000000002', 'ben@test.local', '{}', 'authenticated', 'authenticated'),
  ('16161616-1616-4016-8016-000000000003', 'cem@test.local', '{"full_name": "Cem"}', 'authenticated', 'authenticated'),
  ('16161616-1616-4016-8016-000000000004', 'cem2@test.local', '{"full_name": "cem"}', 'authenticated', 'authenticated');

select is((select display_name from public.profiles where id = '16161616-1616-4016-8016-000000000003'), 'Cem', 'provider name kept');
select is((select display_name from public.profiles where id = '16161616-1616-4016-8016-000000000004'), 'cem 2', 'provider name made unique, case-insensitive');
select throws_ok(
  $$ update public.profiles set display_name = 'CEM' where id = '16161616-1616-4016-8016-000000000002' $$,
  '23505', null, 'unique index refuses a taken name'
);

-- Onboarding: the default name is used and made unique
set local role authenticated;
set local request.jwt.claims = '{"sub": "16161616-1616-4016-8016-000000000001", "role": "authenticated"}';
select is(public.complete_onboarding('easy', 'Quiet Vermeer') -> 'profile' ->> 'display_name', 'Quiet Vermeer', 'default name given at onboarding');

set local request.jwt.claims = '{"sub": "16161616-1616-4016-8016-000000000002", "role": "authenticated"}';
select is(public.complete_onboarding('easy', 'quiet vermeer') -> 'profile' ->> 'display_name', 'quiet vermeer 2', 'taken default gets a number');

set local request.jwt.claims = '{"sub": "16161616-1616-4016-8016-000000000003", "role": "authenticated"}';
select is(public.complete_onboarding('easy', 'Bold Monet') -> 'profile' ->> 'display_name', 'Cem', 'an existing name is not replaced by the default');

-- set_display_name
set local request.jwt.claims = '{"sub": "16161616-1616-4016-8016-000000000002", "role": "authenticated"}';
select throws_ok($$ select public.set_display_name('QUIET VERMEER') $$, '23505', 'display_name_taken', 'taken name refused');
select throws_ok($$ select public.set_display_name('   ') $$, '22023', 'display_name_empty', 'empty name refused');
select throws_ok($$ select public.set_display_name(repeat('x', 41)) $$, '22023', 'display_name_too_long', 'long name refused');
select is(public.set_display_name('  Ben  ') ->> 'display_name', 'Ben', 'name changed and trimmed');
select is(public.set_display_name('BEN') ->> 'display_name', 'BEN', 'own name with other case is allowed');
select is((select display_name from public.profiles), 'BEN', 'only the own profile is visible and changed');

set local request.jwt.claims = '{"sub": "16161616-1616-4016-8016-000000000001", "role": "authenticated"}';
select is(public.set_display_name('quiet vermeer 2') ->> 'display_name', 'quiet vermeer 2', 'a freed name can be taken');

reset role;
set local role anon;
select throws_ok($$ select public.set_display_name('Anon') $$, '42501', null, 'anon cannot call set_display_name');
reset role;

-- Long names keep 40 characters with the number
select is(
  char_length(private.unique_display_name((select repeat('y', 40)), null)),
  40, 'free long name kept'
);
insert into auth.users (id, email, raw_user_meta_data, aud, role)
values ('16161616-1616-4016-8016-000000000005', 'y@test.local', jsonb_build_object('name', repeat('y', 40)), 'authenticated', 'authenticated');
select is(private.unique_display_name(repeat('y', 40), null), repeat('y', 38) || ' 2', 'number fits in 40 characters');

select * from finish();
rollback;
