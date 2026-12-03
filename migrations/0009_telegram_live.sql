-- Pinned "live board" messages that the bot edits in place whenever sales / expenses / stock change.
create table if not exists telegram_live (
  chat_id     text not null,
  kind        text not null default 'today',
  message_id  bigint not null,
  updated_at  timestamptz not null default now(),
  primary key (chat_id, kind)
);
