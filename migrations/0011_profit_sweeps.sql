-- Profit vault sweeps (ตัดยอดโอนเก็บกำไรเข้าเซฟ/บัญชีเก็บ):
-- Tracks how much profit has been swept/transferred into savings vs remaining profit on hand,
-- without distorting actual shop expenses!
create table if not exists profit_sweeps (
  id          bigserial primary key,
  amount      numeric(12,2) not null check (amount > 0),
  channel     text not null default 'bank' check (channel in ('bank','cash_safe','promptpay')),
  destination text not null default 'บัญชีเก็บกำไร',
  note        text,
  staff_label text,
  created_at  timestamptz not null default now()
);

create index if not exists profit_sweeps_created_idx on profit_sweeps (created_at desc);
