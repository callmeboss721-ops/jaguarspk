-- Smart Chat POS carts + Facebook Messenger staff chats & runtime bot settings
create table if not exists chat_pos_carts (
  id             bigserial primary key,
  platform       text not null default 'tg',
  chat_id        text not null,
  user_id        text not null,
  items_json     text not null default '[]',
  pending_group  text,
  pending_qty    integer not null default 1,
  preset_method  text,
  slip_ref       text,
  updated_at     timestamptz not null default now(),
  unique (platform, chat_id, user_id)
);

create table if not exists messenger_chats (
  psid        text primary key,
  name        text,
  notify      boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists bot_config (
  key         text primary key,
  value       text not null,
  updated_at  timestamptz not null default now()
);
