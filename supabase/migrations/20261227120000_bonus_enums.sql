-- Bonus games (specs/034-bonus-games): enum values first, in a migration of their own (a new enum value
-- cannot be used in the transaction that adds it).
alter type public.currency_reason add value if not exists 'bonus';
