-- JAGUAR SPK: shift closing reports (cash vs QR vs delivery reconciliation).

create table if not exists shift_closes (
  id             serial primary key,
  staff_label    text,
  cash_expected  integer not null default 0,
  cash_counted   integer not null default 0,
  cash_diff      integer not null default 0,
  qr_total       integer not null default 0,
  delivery_total integer not null default 0,
  grand_total    integer not null default 0,
  order_count    integer not null default 0,
  stamp_count    integer not null default 0,
  redeem_count   integer not null default 0,
  note           text,
  created_at     timestamptz not null default now()
);
create index if not exists shift_closes_created_idx on shift_closes (created_at desc);
