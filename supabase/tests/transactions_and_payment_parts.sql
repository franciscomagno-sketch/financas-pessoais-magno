\set ON_ERROR_STOP on
BEGIN;

INSERT INTO auth.users (id, aud, role, email)
VALUES
  ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'transactions-one@example.test'),
  ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'transactions-two@example.test')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.finance_accounts (id, user_id, name, account_type)
VALUES
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', '11111111-1111-4111-8111-111111111111', 'Transactions test account', 'checking'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', '22222222-2222-4222-8222-222222222222', 'Transactions other account', 'checking')
ON CONFLICT (user_id, id) DO NOTHING;

INSERT INTO public.finance_cards (id, user_id, name, credit_limit_cents, closing_day, due_day)
VALUES
  ('cccccccc-cccc-4ccc-8ccc-ccccccccccc3', '11111111-1111-4111-8111-111111111111', 'Transactions test card', 100000, 10, 25)
ON CONFLICT (user_id, id) DO NOTHING;

DO $$
DECLARE
  transaction_id uuid := 'dddddddd-dddd-4ddd-8ddd-ddddddddddd4';
BEGIN
  INSERT INTO public.finance_transactions
    (id, user_id, transaction_type, amount_cents, description, occurred_on, status)
  VALUES
    (transaction_id, '11111111-1111-4111-8111-111111111111', 'expense', 10000, 'Valid mixed payment test', current_date, 'posted');

  INSERT INTO public.finance_transaction_payment_parts
    (user_id, transaction_id, part_number, payment_method, amount_cents, account_id)
  VALUES
    ('11111111-1111-4111-8111-111111111111', transaction_id, 1, 'account', 7000, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1');

  INSERT INTO public.finance_transaction_payment_parts
    (user_id, transaction_id, part_number, payment_method, amount_cents, card_id)
  VALUES
    ('11111111-1111-4111-8111-111111111111', transaction_id, 2, 'card', 3000, 'cccccccc-cccc-4ccc-8ccc-ccccccccccc3');

  INSERT INTO public.finance_transaction_account_movements
    (user_id, transaction_id, movement_number, account_id, direction, amount_cents)
  VALUES
    ('11111111-1111-4111-8111-111111111111', transaction_id, 1, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1', 'debit', 7000);

  INSERT INTO public.finance_transactions
    (id, user_id, transaction_type, amount_cents, description, occurred_on, status)
  VALUES
    ('99999999-9999-4999-8999-999999999999', '22222222-2222-4222-8222-222222222222', 'expense', 5000, 'Other user RLS test', current_date, 'posted');

  INSERT INTO public.finance_transaction_payment_parts
    (user_id, transaction_id, part_number, payment_method, amount_cents, account_id)
  VALUES
    ('22222222-2222-4222-8222-222222222222', '99999999-9999-4999-8999-999999999999', 1, 'account', 5000, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2');

  INSERT INTO public.finance_transaction_account_movements
    (user_id, transaction_id, movement_number, account_id, direction, amount_cents)
  VALUES
    ('22222222-2222-4222-8222-222222222222', '99999999-9999-4999-8999-999999999999', 1, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'debit', 5000);
END;
$$;

-- Deferred constraint triggers must accept the complete 70/30 split.
SET CONSTRAINTS ALL IMMEDIATE;

DO $$
BEGIN
  IF NOT has_table_privilege('authenticated', 'public.finance_transactions', 'SELECT')
     OR has_table_privilege('authenticated', 'public.finance_transactions', 'INSERT')
     OR has_table_privilege('authenticated', 'public.finance_transactions', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.finance_transactions', 'DELETE') THEN
    RAISE EXCEPTION 'authenticated transaction table privileges are not read-only';
  END IF;

  IF NOT has_table_privilege('authenticated', 'public.finance_transaction_payment_parts', 'SELECT')
     OR has_table_privilege('authenticated', 'public.finance_transaction_payment_parts', 'INSERT') THEN
    RAISE EXCEPTION 'authenticated payment-part table privileges are not read-only';
  END IF;

  IF NOT (SELECT relforcerowsecurity FROM pg_class WHERE oid = 'public.finance_transactions'::regclass)
     OR NOT (SELECT relforcerowsecurity FROM pg_class WHERE oid = 'public.finance_transaction_payment_parts'::regclass) THEN
    RAISE EXCEPTION 'row-level security is not forced on transaction tables';
  END IF;
END;
$$;

SELECT set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
SET LOCAL ROLE authenticated;

SELECT 1 / CASE WHEN count(*) = 1 THEN 1 ELSE 0 END AS transaction_rls_check
FROM public.finance_transactions;
SELECT 1 / CASE WHEN count(*) = 2 THEN 1 ELSE 0 END AS payment_parts_rls_check
FROM public.finance_transaction_payment_parts;

ROLLBACK;
