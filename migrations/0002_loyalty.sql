-- JAGUAR SPK loyalty: server-side stamp cards, stamped only by staff.

create table if not exists members (
  user_id     text primary key,
  member_code text not null unique,
  created_at  timestamptz not null default now()
);

create table if not exists stamp_balances (
  user_id    text not null references members (user_id) on delete cascade,
  kind       text not null check (kind in ('kratom', 'cannabis')),
  points     integer not null default 0 check (points >= 0 and points <= 10),
  updated_at timestamptz not null default now(),
  primary key (user_id, kind)
);

create table if not exists stamp_events (
  id           serial primary key,
  user_id      text not null references members (user_id) on delete cascade,
  kind         text not null check (kind in ('kratom', 'cannabis')),
  action       text not null check (action in ('stamp', 'redeem', 'adjust')),
  delta        integer not null,
  points_after integer not null,
  staff_label  text,
  created_at   timestamptz not null default now()
);
create index if not exists stamp_events_user_idx on stamp_events (user_id, created_at desc);

-- Brute-force protection for the staff PIN.
create table if not exists staff_pin_failures (
  id         serial primary key,
  ip         text not null,
  created_at timestamptz not null default now()
);
create index if not exists staff_pin_failures_ip_idx on staff_pin_failures (ip, created_at desc);
