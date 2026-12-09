-- =============================================================================
-- Enum values for 20261209180100_puzzle_decisions.sql. A new enum value cannot
-- be used in the transaction that adds it, so they come in their own migration.
--   expired          a started attempt with no move for 10 minutes
--   full_collection  coins for opening every tile of a section (once per section)
-- =============================================================================
alter type public.attempt_status add value if not exists 'expired';
alter type public.currency_reason add value if not exists 'full_collection';
