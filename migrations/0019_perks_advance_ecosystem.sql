-- Ecosystem: giveaway / freebie / staff quota / staff-buy-at-cost + advance payer.
-- Additive & idempotent.

-- Who advanced the money for a "สำรองจ่าย" expense (editable afterwards).
alter table ledger_entries add column if not exists advanced_by text;

-- Allow new stock move kinds for perks + staff buying at cost.
alter table stock_moves drop constraint if exists stock_moves_kind_check;
alter table stock_moves add constraint stock_moves_kind_check
  check (kind in ('receive','sale','adjust','waste','restore','giveaway','freebie','quota','staff_buy'));

create table if not exists staff_perks (
  id            bigserial primary key,
  kind          text not null check (kind in ('giveaway','freebie','quota','staff_buy')),
  item_id       text not null,
  item_name     text not null,
  cat           text not null default 'bottle',
  qty           integer not null check (qty > 0),
  unit_cost     numeric(10,2) not null default 0,
  total_cost    numeric(12,2) not null default 0,
  employee_name text not null,
  recipient     text,
  note          text,
  order_code    text,
  pay_method    text check (pay_method is null or pay_method in ('cash','qr','deduct')),
  paid_amount   numeric(12,2) not null default 0,
  branch        text not null default 'main',
  ledger_id     bigint,
  staff_label   text,
  created_at    timestamptz not null default now()
);
create index if not exists staff_perks_time_idx on staff_perks (created_at desc);
create index if not exists staff_perks_kind_idx on staff_perks (kind, created_at desc);
create index if not exists staff_perks_emp_idx on staff_perks (employee_name, created_at desc);

-- Shift closing: owner safe transfer + next shift opening float
alter table shift_closes add column if not exists safe_transfer_amount numeric(12,2) not null default 0;
alter table shift_closes add column if not exists next_opening_float numeric(12,2) not null default 0;
