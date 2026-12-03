-- Stock tracking, movement ledger, Telegram staff chats.
create table if not exists stock_levels (
  item_id       text primary key,
  qty           integer not null default 0,
  low_threshold integer not null default 5 check (low_threshold >= 0),
  cost          integer not null default 0 check (cost >= 0),
  updated_at    timestamptz not null default now()
);

create table if not exists stock_moves (
  id           bigserial primary key,
  item_id      text not null,
  kind         text not null check (kind in ('receive','sale','adjust','waste','restore')),
  delta        integer not null,
  qty_after    integer not null,
  ref          text,
  staff_label  text,
  note         text,
  created_at   timestamptz not null default now()
);
create index if not exists stock_moves_item_idx on stock_moves (item_id, created_at desc);
create index if not exists stock_moves_time_idx on stock_moves (created_at desc);

create table if not exists telegram_chats (
  chat_id      text primary key,
  name         text,
  notify       boolean not null default true,
  created_at   timestamptz not null default now()
);
