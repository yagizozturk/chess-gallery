-- Enum value for 20261228120100_title_bar.sql. A new enum value cannot be used in the transaction that
-- adds it, so it comes in its own migration.
--   puzzle_loss  brushes a puzzle takes: solved after a wrong move, or given up (a negative amount)
alter type public.currency_reason add value if not exists 'puzzle_loss';
