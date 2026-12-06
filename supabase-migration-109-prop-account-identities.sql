-- AEGIS 109 — readable prop-account identities and per-account trading phases.
-- account_name remains the existing application identifier so legacy journal
-- links keep working. The optional fields below are account metadata.

alter table public.account_balances
  add column if not exists account_alias text,
  add column if not exists firm_account_number text,
  add column if not exists prop_phase text;

alter table public.account_balances
  add constraint account_balances_account_alias_length_check
  check (account_alias is null or char_length(btrim(account_alias)) between 1 and 48);

alter table public.account_balances
  add constraint account_balances_firm_account_number_length_check
  check (firm_account_number is null or char_length(btrim(firm_account_number)) between 1 and 120);

alter table public.account_balances
  add constraint account_balances_prop_phase_check
  check (prop_phase is null or prop_phase in ('pending', 'challenge', 'funded'));

create unique index if not exists account_balances_user_firm_number_idx
  on public.account_balances (user_id, lower(firm_account_number))
  where firm_account_number is not null;
