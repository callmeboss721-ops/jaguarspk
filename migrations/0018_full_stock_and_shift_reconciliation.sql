-- JAGUAR SPK: shift_closes reconciliation breakdown columns (opening float, cash in, cash out, counter withdrawals).
-- Runtime 100% 16-SKU stock linkage (including shared gram pool for superboof1/superboof) is auto-seeded by ensureFullCatalogStockLinked().

alter table shift_closes add column if not exists opening_float integer not null default 0;
alter table shift_closes add column if not exists cash_sales_in integer not null default 0;
alter table shift_closes add column if not exists cash_expenses_out integer not null default 0;
alter table shift_closes add column if not exists counter_withdrawals_out integer not null default 0;

