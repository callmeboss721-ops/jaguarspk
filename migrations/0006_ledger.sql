-- Income/expense ledger + slip references (internal back-office).
create table if not exists ledger_entries (
  id          bigserial primary key,
  kind        text not null check (kind in ('income','expense')),
  amount      numeric(12,2) not null check (amount > 0),
  category    text not null default 'อื่นๆ',
  method      text not null default 'cash' check (method in ('cash','qr','transfer')),
  note        text,
  source      text not null default 'manual' check (source in ('manual','slip','telegram')),
  slip_ref    text,
  slip_bank   text,
  slip_at     timestamptz,
  order_code  text,
  counts      boolean not null default true,  -- false = confirms an existing order's payment (avoid double count)
  staff_label text,
  created_at  timestamptz not null default now()
);
create unique index if not exists ledger_slip_ref_uidx on ledger_entries (slip_ref) where slip_ref is not null;
create index if not exists ledger_time_idx on ledger_entries (created_at desc);
