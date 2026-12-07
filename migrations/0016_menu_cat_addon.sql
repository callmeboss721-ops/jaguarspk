-- Allow the 'addon' menu category (ice cup, fresh palm mixer, rolling kit).
alter table menu_items_custom drop constraint if exists menu_items_custom_cat_check;
alter table menu_items_custom add constraint menu_items_custom_cat_check check (cat in ('bottle', 'flower', 'smoke', 'addon'));
