create table if not exists telegram_drafts (
  id          bigserial primary key,
  chat_id     text not null,
  user_id     text not null,
  kind        text not null default 'expense' check (kind in ('income','expense')),
  amount      numeric(12,2),
  note        text,
  category    text,
  file_id     text,
  file_uid    text,
  awaiting    boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists telegram_drafts_chat_idx on telegram_drafts (chat_id, user_id, created_at desc);
