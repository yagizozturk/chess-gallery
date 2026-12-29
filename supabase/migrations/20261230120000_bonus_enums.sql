-- Enum value for 20261230120100_bonus_games.sql. A new enum value cannot be used in the transaction that
-- adds it, so it comes in its own migration.
--   bonus  brushes of a bonus game's win (specs/036-bonus-games)
alter type public.currency_reason add value if not exists 'bonus';
