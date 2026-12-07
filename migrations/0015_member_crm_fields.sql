-- Member CRM fields: staff notes, VIP tag, and updated_at timestamp.
alter table members add column if not exists note text;
alter table members add column if not exists vip_tag text;
alter table members add column if not exists updated_at timestamptz not null default now();
create index if not exists members_vip_tag_idx on members (vip_tag) where vip_tag is not null;
