-- Support ultra-fast 1-field member login (Phone OR Nickname OR 6-digit PIN alone).
-- Stores an HMAC-indexed digest of the member's 6-digit PIN plus an optional encrypted/recoverable
-- server-only PIN reference so Better Auth email/password sign-in can complete from ANY 1 of the 3 fields.
create table if not exists member_quick_keys (
  user_id text primary key references "user" ("id") on delete cascade,
  phone text not null unique,
  nickname_lower text not null unique,
  pin_hash text not null,
  pin_cipher text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_member_quick_keys_pin_hash on member_quick_keys (pin_hash);
