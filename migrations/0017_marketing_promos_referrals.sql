-- Marketing campaigns: promo codes + referral attribution events
create table if not exists promo_codes (
  code text primary key,
  title text not null,
  discount_thb integer not null check (discount_thb >= 0 and discount_thb <= 5000),
  min_subtotal integer not null default 0 check (min_subtotal >= 0 and min_subtotal <= 100000),
  bonus_note text,
  active boolean not null default true,
  used_count integer not null default 0 check (used_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into promo_codes (code, title, discount_thb, min_subtotal, bonus_note, active)
values
  ('NIGHT20', 'ส่วนลดกะดึก ฿20 (ครบ ฿150)', 20, 150, 'โปรกะดึก ลดทันที ฿20', true),
  ('FREEICE', 'ฟรีชุดแก้วน้ำแข็ง ฿10 (ครบ ฿100)', 10, 100, 'ลดค่าชุดแก้วน้ำแข็ง JAGUAR ฿10', true),
  ('VIP30', 'ส่วนลดแก๊ง VIP ฿30 (ครบ ฿250)', 30, 250, 'โปรจัดเซตปาร์ตี้ ลดทันที ฿30', true)
on conflict (code) do nothing;

create table if not exists referral_events (
  id bigserial primary key,
  referrer_code text not null,
  order_code text not null unique,
  subtotal integer not null check (subtotal >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_referral_events_referrer on referral_events (referrer_code, created_at desc);
