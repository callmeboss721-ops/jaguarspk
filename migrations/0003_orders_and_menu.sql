-- JAGUAR SPK: order tracking + staff live menu/price management.

create table if not exists orders (
  id          serial primary key,
  order_code  text not null unique,
  user_id     text,
  items_json  text not null,
  total       integer not null check (total >= 0),
  status      text not null default 'received' check (status in ('received', 'delivering', 'delivered', 'cancelled')),
  area        text,
  note        text,
  staff_label text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists orders_user_idx on orders (user_id, created_at desc);
create index if not exists orders_status_idx on orders (status, created_at desc);

create table if not exists menu_items_custom (
  id         text primary key,
  name       text not null,
  tag        text not null,
  price      integer not null check (price >= 0),
  cat        text not null check (cat in ('bottle', 'flower')),
  image      text not null,
  note       text not null default '',
  in_stock   boolean not null default true,
  updated_at timestamptz not null default now()
);
