-- One commission per Stripe payment, one open payout per partner, one payout per
-- Stripe transfer (Dec 24, 2026).
-- Additive: three indexes, no data change. Safe to run more than once.
--
-- The code already can't write either twice: a commission's row id is worked out
-- from the Stripe payment it is for, and a payout's from the payouts before it
-- (rowIdFor in lib/affiliate-balance.ts), so the primary key refuses a repeat.
-- These say the same thing in the database itself, so a row added by hand or by
-- code written later is held to it too.
--
-- Checked on Dec 24 before writing this: both tables are empty in production, so
-- the indexes build at once.

CREATE UNIQUE INDEX IF NOT EXISTS affiliate_conversions_payment_key
  ON public.affiliate_conversions (stripe_session_id)
  WHERE stripe_session_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS affiliate_payouts_one_open_key
  ON public.affiliate_payouts (affiliate_id)
  WHERE status IN ('requested', 'approved', 'processing');

CREATE UNIQUE INDEX IF NOT EXISTS affiliate_payouts_transfer_key
  ON public.affiliate_payouts (stripe_transfer_id)
  WHERE stripe_transfer_id IS NOT NULL;
