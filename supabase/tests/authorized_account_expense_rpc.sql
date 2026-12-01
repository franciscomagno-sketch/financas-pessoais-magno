\set ON_ERROR_STOP on
BEGIN;
INSERT INTO auth.users(id,aud,role,email) VALUES ('33333333-3333-4333-8333-333333333333','authenticated','authenticated','atomic-expense@test.invalid') ON CONFLICT(id) DO NOTHING;
INSERT INTO public.finance_accounts(id,user_id,name,account_type) VALUES
('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1','33333333-3333-4333-8333-333333333333','Atomic A','checking'),
('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2','33333333-3333-4333-8333-333333333333','Atomic B','checking');
INSERT INTO public.finance_transactions(id,user_id,transaction_type,amount_cents,description,occurred_on,status) VALUES
('cccccccc-cccc-4ccc-8ccc-ccccccccccc3','33333333-3333-4333-8333-333333333333','income',10000,'Seed A',current_date,'posted'),
('dddddddd-dddd-4ddd-8ddd-ddddddddddd4','33333333-3333-4333-8333-333333333333','income',5000,'Seed B',current_date,'posted');
INSERT INTO public.finance_transaction_account_movements(user_id,transaction_id,movement_number,account_id,direction,amount_cents) VALUES
('33333333-3333-4333-8333-333333333333','cccccccc-cccc-4ccc-8ccc-ccccccccccc3',1,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1','credit',10000),
('33333333-3333-4333-8333-333333333333','dddddddd-dddd-4ddd-8ddd-ddddddddddd4',1,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2','credit',5000);
SET CONSTRAINTS ALL DEFERRED;
SELECT set_config('request.jwt.claim.sub','33333333-3333-4333-8333-333333333333',true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
  uid uuid := '33333333-3333-4333-8333-333333333333';
  auth_id uuid := 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee5';
  idem uuid := 'ffffffff-ffff-4fff-8fff-fffffffffff6';
  bad_auth uuid := '11111111-aaaa-4aaa-8aaa-111111111117';
  bad_idem uuid := '22222222-bbbb-4bbb-8bbb-222222222228';
  payload jsonb;
  bad_payload jsonb;
  result jsonb;
  txn uuid;
  rejected boolean := false;
BEGIN
  payload := jsonb_build_object('transaction_type','expense','amount_cents',9000,'description','Atomic split expense','occurred_on',current_date::text,'category_id',null,
    'parts',jsonb_build_array(jsonb_build_object('account_id','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1','amount_cents',4000),jsonb_build_object('account_id','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2','amount_cents',5000)));
  PERFORM public.authorize_finance_transaction(auth_id,'create',NULL,payload);
  result := public.create_authorized_account_expense(auth_id,idem,payload);
  IF result->>'status' <> 'created' THEN RAISE EXCEPTION 'expected created result, got %',result; END IF;
  txn := (result->>'transaction_id')::uuid;
  IF (SELECT count(*) FROM public.finance_transaction_payment_parts WHERE user_id=uid AND transaction_id=txn) <> 2 THEN RAISE EXCEPTION 'expected two payment parts'; END IF;
  IF (SELECT count(*) FROM public.finance_transaction_account_movements WHERE user_id=uid AND transaction_id=txn AND direction='debit') <> 2 THEN RAISE EXCEPTION 'expected two account debits'; END IF;
  IF (SELECT sum(amount_cents) FROM public.finance_transaction_account_movements WHERE user_id=uid AND transaction_id=txn AND direction='debit') <> 9000 THEN RAISE EXCEPTION 'debit total mismatch'; END IF;
  result := public.create_authorized_account_expense(auth_id,idem,payload);
  IF result->>'status' <> 'already_created' OR (result->>'transaction_id')::uuid <> txn THEN RAISE EXCEPTION 'idempotent replay did not return original transaction'; END IF;
  bad_payload := jsonb_build_object('transaction_type','expense','amount_cents',7000,'description','Insufficient atomic expense','occurred_on',current_date::text,'category_id',null,
    'parts',jsonb_build_array(jsonb_build_object('account_id','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1','amount_cents',7000)));
  PERFORM public.authorize_finance_transaction(bad_auth,'create',NULL,bad_payload);
  BEGIN
    PERFORM public.create_authorized_account_expense(bad_auth,bad_idem,bad_payload);
  EXCEPTION WHEN check_violation THEN rejected := true;
  END;
  IF NOT rejected THEN RAISE EXCEPTION 'insufficient balance was accepted'; END IF;
END $$;
RESET ROLE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.finance_transactions WHERE user_id='33333333-3333-4333-8333-333333333333' AND description='Insufficient atomic expense') THEN RAISE EXCEPTION 'failed expense was partially written'; END IF;
  IF (SELECT consumed_at FROM public.finance_transaction_authorizations WHERE user_id='33333333-3333-4333-8333-333333333333' AND authorization_id='11111111-aaaa-4aaa-8aaa-111111111117') IS NOT NULL THEN RAISE EXCEPTION 'failed authorization was consumed'; END IF;
END $$;
ROLLBACK;