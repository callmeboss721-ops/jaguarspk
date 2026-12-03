-- Allow the 'smoke' menu category (cigarette packs).
alter table menu_items_custom drop constraint if exists menu_items_custom_cat_check;
alter table menu_items_custom add constraint menu_items_custom_cat_check check (cat in ('bottle', 'flower', 'smoke'));
