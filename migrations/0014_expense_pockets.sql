-- 3-pocket expense tracking (สดหน้าเคาน์เตอร์ / เงินพักทุน / สำรองจ่าย) + dual-pocket splits & adjustments
alter table ledger_entries add column if not exists pocket text not null default 'counter_cash';
alter table ledger_entries add column if not exists pocket_amount numeric(12,2);
alter table ledger_entries add column if not exists pocket2 text;
alter table ledger_entries add column if not exists pocket2_amount numeric(12,2) not null default 0;
alter table ledger_entries add column if not exists advance_cleared boolean not null default false;

create table if not exists pocket_adjustments (
  id          bigserial primary key,
  pocket      text not null check (pocket in ('counter_cash','working_capital','advance')),
  delta       numeric(12,2) not null,
  note        text,
  staff_label text,
  created_at  timestamptz not null default now()
);
create index if not exists pocket_adjustments_time_idx on pocket_adjustments (created_at desc);
