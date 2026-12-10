-- JAGUAR SPK: owner-creatable menu subcategories (หมวดย่อย) under the 4 fixed
-- top-level menu categories. Built-in catalog SKUs (src/lib/catalog.ts MENU)
-- have no row in menu_items_custom, so item → subcat assignments live in a
-- side table keyed by item id that works for built-in AND custom items alike.
create table if not exists menu_subcats (
  id text primary key,
  cat text not null check (cat in ('bottle', 'flower', 'smoke', 'addon')),
  name text not null,
  icon text not null default '',
  sort integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists menu_subcats_cat_sort_idx on menu_subcats (cat, sort);

create table if not exists menu_item_subcat (
  item_id text primary key,
  subcat_id text not null,
  updated_at timestamptz not null default now()
);

create index if not exists menu_item_subcat_subcat_idx on menu_item_subcat (subcat_id);
