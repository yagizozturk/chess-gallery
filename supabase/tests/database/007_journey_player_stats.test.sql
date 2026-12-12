begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, email, aud, role)
values ('77777777-7777-4777-8777-777777777777', 'gale@test.local', 'authenticated', 'authenticated');

create function pg_temp.first_chapter(p_order int) returns uuid language sql as $$
  select c.id from public.chapters c join public.sections s on s.id = c.section_id
  where s.order_index = 1 and c.order_index = p_order
$$;
-- Plays a chapter's puzzle: clean, or with one wrong move.
create function pg_temp.play(p_chapter uuid, p_wrong int) returns jsonb language plpgsql as $$
declare
  v record;
  n int;
begin
  select * into v from public.start_puzzle_attempt(p_chapter);
  n := (array_length(regexp_split_to_array(v.moves, ' '), 1) + 1) / 2;
  return public.save_puzzle_attempt(v.attempt_id, 'completed', 0, n, p_wrong, 0, n);
end;
$$;
create function pg_temp.player() returns jsonb language sql as $$ select public.get_journey() -> 'player' $$;
create function pg_temp.ledger() returns bigint language sql as $$
  select coalesce(sum(amount), 0)::bigint from public.currency_ledger
  where user_id = '77777777-7777-4777-8777-777777777777'
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub": "77777777-7777-4777-8777-777777777777", "role": "authenticated"}';
select public.complete_onboarding('easy');

select is(pg_temp.player(), '{"coins": 0, "clean_streak": 0}'::jsonb, 'a fresh player has no coins and no streak');

select pg_temp.play(pg_temp.first_chapter(1), 0);
select ok((pg_temp.player() ->> 'coins')::bigint > 0, 'a solve brings coins');
select is((pg_temp.player() ->> 'coins')::bigint, pg_temp.ledger(), 'coins are the ledger balance');
select is((pg_temp.player() ->> 'clean_streak')::int, 1, 'a clean solve starts the streak');

select pg_temp.play(pg_temp.first_chapter(2), 0);
select is((pg_temp.player() ->> 'clean_streak')::int, 2, 'a second clean solve extends it');

select pg_temp.play(pg_temp.first_chapter(3), 1);
select is((pg_temp.player() ->> 'clean_streak')::int, 0, 'a wrong move ends it');
select is((pg_temp.player() ->> 'coins')::bigint, pg_temp.ledger(), 'still the ledger balance');

select * from finish();
rollback;
