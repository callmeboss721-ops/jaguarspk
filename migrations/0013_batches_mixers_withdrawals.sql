-- Boil batches (หม้อต้ม & ต้นทุนมิกเซอร์) + staff withdrawals (พนักงานเบิก / ชื่อ x)
create table if not exists boil_batches (
  id               bigserial primary key,
  batch_code       text not null,
  flavor           text not null check (flavor in ('red','silver','kai')),
  palm_sugar_qty   numeric(8,2) not null default 0,
  dingfong_qty     numeric(8,2) not null default 0,
  syrup_flavor     text not null default 'red' check (syrup_flavor in ('red','silver','kai')),
  syrup_qty        numeric(8,2) not null default 0,
  syrup_unit_cost  numeric(10,2) not null default 60,
  ice_sack_qty     numeric(8,2) not null default 0,
  leaf_other_cost  numeric(10,2) not null default 0,
  total_cost       numeric(12,2) not null,
  bottles_yield    integer not null check (bottles_yield > 0),
  cost_per_bottle  numeric(10,2) not null,
  boil_minutes     integer not null check (boil_minutes > 0),
  added_to_stock   boolean not null default true,
  logged_expense   boolean not null default false,
  note             text,
  staff_label      text,
  created_at       timestamptz not null default now()
);
create index if not exists boil_batches_time_idx on boil_batches (created_at desc);

create table if not exists staff_withdrawals (
  id            bigserial primary key,
  employee_name text not null,
  amount        numeric(12,2) not null check (amount > 0),
  note          text,
  ledger_id     bigint,
  staff_label   text,
  created_at    timestamptz not null default now()
);
create index if not exists staff_withdrawals_time_idx on staff_withdrawals (created_at desc);
create index if not exists staff_withdrawals_emp_idx on staff_withdrawals (employee_name, created_at desc);
