\set ON_ERROR_STOP on
BEGIN;
DO $$
DECLARE u uuid:='11111111-1111-4111-8111-111111111111'; a uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); t uuid:=gen_random_uuid(); bad uuid:=gen_random_uuid(); rejected boolean:=false;
BEGIN
INSERT INTO auth.users(id,aud,role,email) VALUES(u,'authenticated','authenticated','edge@test.invalid') ON CONFLICT(id) DO NOTHING;
INSERT INTO public.finance_accounts(id,user_id,name,account_type) VALUES(a,u,'Edge','checking');
INSERT INTO public.finance_cards(id,user_id,name,credit_limit_cents,closing_day,due_day) VALUES(c,u,'Card',100000,10,25);
INSERT INTO public.finance_transactions(id,user_id,transaction_type,amount_cents,description,occurred_on,status) VALUES(t,u,'expense',2500,'Card only',current_date,'posted');
INSERT INTO public.finance_transaction_payment_parts(user_id,transaction_id,part_number,payment_method,amount_cents,card_id) VALUES(u,t,1,'card',2500,c);
SET CONSTRAINTS ALL IMMEDIATE;
SET CONSTRAINTS ALL DEFERRED;
BEGIN
INSERT INTO public.finance_transactions(id,user_id,transaction_type,amount_cents,description,occurred_on,status) VALUES(bad,u,'expense',4000,'Bad sum',current_date,'posted');
INSERT INTO public.finance_transaction_payment_parts(user_id,transaction_id,part_number,payment_method,amount_cents,account_id) VALUES(u,bad,1,'account',3000,a);
INSERT INTO public.finance_transaction_account_movements(user_id,transaction_id,movement_number,account_id,direction,amount_cents) VALUES(u,bad,1,a,'debit',3000);
SET CONSTRAINTS ALL IMMEDIATE;
EXCEPTION WHEN SQLSTATE 'P0001' THEN
IF position('payment parts must contain' IN SQLERRM)=0 THEN RAISE; END IF;
rejected:=true;
END;
IF NOT rejected THEN RAISE EXCEPTION 'mismatched payment parts were accepted'; END IF;
END; $$;
ROLLBACK;