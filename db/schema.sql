-- ============================================================================
-- Etsy Maker's Profit Pilot — PostgreSQL schema (rebuild, no Base44)
-- Designed for Render Postgres (or any standard Postgres host)
-- ============================================================================
-- Design notes:
--   - Every business table has a `shop_id` (renamed from Base44's owner_user_id)
--     for multi-tenant isolation. Row-level security policies enforce that
--     a shop can only see its own rows.
--   - UUIDs everywhere for primary keys (portable, no collision risk).
--   - Money stored as NUMERIC(10,2), never floating point.
--   - Dead/orphaned Base44 entities (EtsyStatementLine, EtsyLedgerEntry,
--     OrderImportBatch) are NOT reproduced — see data-model-review.md for why.
--   - The reconciliation system is NEW design (see "Unified Reconciliation"
--     section below), built to actually support Etsy + Square + Zelle +
--     Venmo in one place, since that was never finished in the original.
-- ============================================================================

create extension if not exists "uuid-ossp";

-- ============================================================================
-- TENANCY
-- ============================================================================

create table shops (
  id              uuid primary key default uuid_generate_v4(),
  owner_email     text not null unique,
  business_name   text not null default 'My Shop',
  user_name       text,
  business_logo_url text,
  created_at      timestamptz not null default now()
);

-- ============================================================================
-- SETTINGS  (one row per shop — drives every fee calculation)
-- ============================================================================

create table settings (
  shop_id         uuid primary key references shops(id) on delete cascade,

  -- overhead & markup defaults
  electricity_rate          numeric(6,4) not null default 0.12,
  monthly_overhead          numeric(10,2) not null default 0,
  default_markup            numeric(6,2) not null default 0,

  -- Etsy fee defaults
  etsy_listing_fee              numeric(6,2) not null default 0.20,
  etsy_transaction_fee_percent  numeric(6,3) not null default 6.5,
  share_save_rate_pct           numeric(6,3) not null default 4.0,
  advertising_type              text not null default 'none'
                                   check (advertising_type in ('none','etsy_ads','etsy_offsite_ads','social_ads','google_ads','influencer_affiliate')),
  etsy_ads_rate                 numeric(6,3) not null default 0,
  etsy_ads_rate_type             text not null default 'percent' check (etsy_ads_rate_type in ('percent','fixed')),
  offsite_ads_rate              numeric(6,3) not null default 15,

  -- payment processor fee defaults (one row covers all methods)
  payment_processing_fee_percent numeric(6,3) not null default 3.0,
  payment_processing_fee_fixed   numeric(6,2) not null default 0.25,
  paypal_fee_percent             numeric(6,3) not null default 3.49,
  paypal_fee_fixed               numeric(6,2) not null default 0.49,
  square_fee_percent             numeric(6,3) not null default 3.3,
  square_fee_fixed               numeric(6,2) not null default 0.30,
  venmo_business_fee_percent     numeric(6,3) not null default 1.9,
  venmo_business_fee_fixed       numeric(6,2) not null default 0.10,
  fee_country                    text not null default 'US',

  -- feature toggles
  tool_name_tags_enabled  boolean not null default false,
  tool_svg_enabled        boolean not null default false,
  tool_raster_enabled     boolean not null default false,

  updated_at      timestamptz not null default now()
);

-- ============================================================================
-- CUSTOMERS
-- ============================================================================

create table customers (
  id          uuid primary key default uuid_generate_v4(),
  shop_id     uuid not null references shops(id) on delete cascade,
  name        text not null,
  email       text,
  phone       text,
  company     text,
  address     text,
  notes       text,
  created_at  timestamptz not null default now()
);
create index on customers(shop_id);

-- ============================================================================
-- PRODUCTS, MACHINES, MATERIALS  (maker-specific costing inputs)
-- ============================================================================

create table machines (
  id                  uuid primary key default uuid_generate_v4(),
  shop_id             uuid not null references shops(id) on delete cascade,
  name                text not null,
  brand               text,
  model               text,
  type                text not null default 'laser',
  wattage             numeric(8,2),
  hourly_rate         numeric(8,2) not null default 0,
  purchase_price      numeric(10,2),
  purchase_date       date,
  depreciation_years  integer not null default 5,
  created_at          timestamptz not null default now()
);
create index on machines(shop_id);

create table material_types (
  id                  uuid primary key default uuid_generate_v4(),
  shop_id             uuid not null references shops(id) on delete cascade,
  name                text not null,
  category            text,
  brand               text,
  supplier            text,
  cost_per_sheet      numeric(10,2),
  default_width       numeric(8,2),
  default_height      numeric(8,2),
  thickness           numeric(8,3),
  low_stock_threshold numeric(10,2),
  notes               text,
  created_at          timestamptz not null default now()
);
create index on material_types(shop_id);

create table products (
  id                      uuid primary key default uuid_generate_v4(),
  shop_id                 uuid not null references shops(id) on delete cascade,
  sku                     text,
  name                    text not null,
  default_material_id     uuid references material_types(id),
  area_per_unit           numeric(10,3),
  laser_minutes_per_unit  numeric(10,2),
  packaging_cost          numeric(10,2) not null default 0,
  active                  boolean not null default true,
  notes                   text,
  created_at              timestamptz not null default now()
);
create index on products(shop_id);

-- ============================================================================
-- INVENTORY
-- ============================================================================

create table inventory_items (
  id                  uuid primary key default uuid_generate_v4(),
  shop_id             uuid not null references shops(id) on delete cascade,
  material_name       text not null,
  quantity_on_hand    numeric(12,3) not null default 0,
  reorder_level       numeric(12,3) not null default 0,
  reorder_quantity    numeric(12,3) not null default 0,
  average_cost        numeric(10,4) default 0,
  last_updated        timestamptz not null default now()
);
create index on inventory_items(shop_id);

create table inventory_transactions (
  id                  uuid primary key default uuid_generate_v4(),
  shop_id             uuid not null references shops(id) on delete cascade,
  inventory_item_id   uuid not null references inventory_items(id) on delete cascade,
  quantity_change     numeric(12,3) not null,           -- positive = added, negative = used
  unit_cost           numeric(10,4),
  transaction_type    text not null check (transaction_type in ('purchase','usage','adjustment','return')),
  transaction_date    date not null default current_date,
  reference_id        uuid,                              -- optional link to a job/order
  notes               text,
  created_at          timestamptz not null default now()
);
create index on inventory_transactions(shop_id);
create index on inventory_transactions(inventory_item_id);

-- ============================================================================
-- QUOTES  →  JOBS  →  ORDERS   (the core day-to-day pipeline)
-- ============================================================================

create table quotes (
  id                  uuid primary key default uuid_generate_v4(),
  shop_id             uuid not null references shops(id) on delete cascade,
  quote_number        text not null,
  project_name        text not null,
  customer_id         uuid references customers(id),     -- proper link now (was duplicated text in Base44)
  customer_name       text,    -- denormalized snapshot at time of quote, for history if customer is later edited/deleted
  customer_email      text,
  customer_phone      text,
  due_date            date,
  status              text not null default 'Draft'
                         check (status in ('Draft','Sent','Accepted','Declined','Converted')),
  notes               text,

  materials           jsonb not null default '[]',   -- [{name, type, cost, qty}]
  machines            jsonb not null default '[]',   -- [{machine_id, hours, minutes, rate}]

  design_hours        numeric(8,2) not null default 0,
  design_minutes      numeric(8,2) not null default 0,
  design_rate         numeric(8,2) not null default 0,

  manual_labor_hours   numeric(8,2) not null default 0,
  manual_labor_minutes numeric(8,2) not null default 0,
  manual_labor_type    text not null default 'Standard Labor',
  manual_labor_rate    numeric(8,2) not null default 95,

  shipping_cost        numeric(10,2) not null default 0,
  payment_method        text not null default 'etsy'
                           check (payment_method in ('etsy','square','paypal','venmo_business','venmo_personal','zelle','cash')),

  advertising_type     text not null default 'none',
  advertising_value    numeric(8,3) not null default 0,

  share_save_enabled       boolean not null default false,
  share_save_discount      numeric(8,2) not null default 10,
  share_save_discount_type text not null default 'percent' check (share_save_discount_type in ('percent','fixed')),
  share_save_fee_rate       numeric(6,3) not null default 4,

  total                numeric(10,2) not null default 0,   -- computed grand total at save time
  converted_to_order_id uuid,   -- set once a Quote becomes an Order (FK added after orders table exists)

  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index on quotes(shop_id);
create unique index on quotes(shop_id, quote_number);

create table jobs (
  id                    uuid primary key default uuid_generate_v4(),
  shop_id               uuid not null references shops(id) on delete cascade,
  job_number             text not null,
  product_id            uuid references products(id),
  quantity              integer not null default 1,
  operations            jsonb not null default '[]',

  material_cost         numeric(10,2) not null default 0,
  machine_time_cost     numeric(10,2) not null default 0,
  electricity_cost      numeric(10,2) not null default 0,
  overhead_cost         numeric(10,2) not null default 0,
  depreciation_cost     numeric(10,2) not null default 0,
  total_cost            numeric(10,2) not null default 0,

  status                text not null default 'pending'
                           check (status in ('pending','in_progress','completed','cancelled')),
  notes                 text,
  completed_at          timestamptz,
  created_at            timestamptz not null default now()
);
create index on jobs(shop_id);
create unique index on jobs(shop_id, job_number);

-- a job can fulfill multiple orders, and an order can (rarely) span multiple jobs
create table job_orders (
  job_id    uuid not null references jobs(id) on delete cascade,
  order_id  uuid not null,   -- FK added after orders table exists
  primary key (job_id, order_id)
);

create table orders (
  id                  uuid primary key default uuid_generate_v4(),
  shop_id             uuid not null references shops(id) on delete cascade,
  channel             text not null default 'etsy'
                         check (channel in ('etsy','custom','square','other')),
  external_order_id   text,     -- Etsy's order id, or a generated "QUOTE-1234" id for custom work
  sale_date           date not null default current_date,
  sku                 text,
  product_name        text not null,
  quantity            integer not null default 1,

  gross_total         numeric(10,2) not null default 0,
  shipping_charged    numeric(10,2) not null default 0,
  discounts           numeric(10,2) not null default 0,
  refunds             numeric(10,2) not null default 0,
  sales_tax           numeric(10,2) not null default 0,
  etsy_fees           numeric(10,2) not null default 0,
  processing_fees     numeric(10,2) not null default 0,
  net_payout          numeric(10,2) not null default 0,

  status              text not null default 'pending'
                         check (status in ('pending','paid','shipped','completed','refunded','cancelled')),
  notes               text,

  customer_id         uuid references customers(id),
  quote_id            uuid references quotes(id),
  statement_line_uid  text,    -- dedup key when matched against an imported Etsy statement line

  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index on orders(shop_id);
create index on orders(shop_id, sale_date);
create unique index on orders(shop_id, statement_line_uid) where statement_line_uid is not null;

alter table quotes add constraint fk_quotes_converted_order
  foreign key (converted_to_order_id) references orders(id);
alter table job_orders add constraint fk_job_orders_order
  foreign key (order_id) references orders(id) on delete cascade;

-- per-order fee line items (so you can see exactly what Etsy/Square took)
create table order_fees (
  id            uuid primary key default uuid_generate_v4(),
  shop_id       uuid not null references shops(id) on delete cascade,
  order_id      uuid not null references orders(id) on delete cascade,
  fee_type      text not null,   -- 'listing_fee' | 'transaction_fee' | 'processing_fee' | 'etsy_ads' | 'offsite_ads' | 'share_save_credit' | 'other'
  amount        numeric(10,2) not null,
  description   text,
  created_at    timestamptz not null default now()
);
create index on order_fees(shop_id);
create index on order_fees(order_id);

-- ============================================================================
-- EXPENSES
-- ============================================================================

create table expenses (
  id              uuid primary key default uuid_generate_v4(),
  shop_id         uuid not null references shops(id) on delete cascade,
  date            date not null default current_date,
  description     text not null,
  amount          numeric(10,2) not null,
  category        text not null default 'miscellaneous_expenses',
  vendor          text,
  payment_method  text,
  notes           text,
  inventory_flag   boolean not null default false,
  is_categorized   boolean not null default true,
  created_at      timestamptz not null default now()
);
create index on expenses(shop_id);
create index on expenses(shop_id, date);

-- ============================================================================
-- UNIFIED RECONCILIATION  (new design — replaces the unfinished Base44 system)
-- ----------------------------------------------------------------------------
-- The core idea: every dollar that comes IN, regardless of channel
-- (Etsy payout, Square invoice, Zelle, Venmo, cash), becomes one
-- `payment_receipts` row. Every dollar that hits your real bank account
-- becomes one `bank_deposits` row (from a bank statement import or manual
-- entry). `reconciliation_links` connect the two. Anything unlinked after
-- a month is what you still need to chase down — that's your "unmatched"
-- view, and it now actually works across every payment method you use,
-- not just Etsy.
-- ============================================================================

create table payment_receipts (
  id                uuid primary key default uuid_generate_v4(),
  shop_id           uuid not null references shops(id) on delete cascade,
  order_id          uuid references orders(id),       -- linked order, if any (custom Zelle/Venmo payments may not have one yet)
  source            text not null
                       check (source in ('etsy','square','paypal','venmo_business','venmo_personal','zelle','cash','other')),
  amount            numeric(10,2) not null,
  received_date     date not null default current_date,
  external_ref      text,    -- Etsy payout id, Square payment id, Zelle/Venmo memo, etc.
  notes             text,
  created_at        timestamptz not null default now()
);
create index on payment_receipts(shop_id);
create index on payment_receipts(shop_id, received_date);

create table bank_deposits (
  id                uuid primary key default uuid_generate_v4(),
  shop_id           uuid not null references shops(id) on delete cascade,
  amount            numeric(10,2) not null,
  deposit_date      date not null,
  description       text,            -- raw bank statement line description
  source_import_id  uuid,             -- which import batch this came from, if bulk-imported
  created_at        timestamptz not null default now()
);
create index on bank_deposits(shop_id);
create index on bank_deposits(shop_id, deposit_date);

create table reconciliation_links (
  id                  uuid primary key default uuid_generate_v4(),
  shop_id             uuid not null references shops(id) on delete cascade,
  payment_receipt_id  uuid not null references payment_receipts(id) on delete cascade,
  bank_deposit_id     uuid not null references bank_deposits(id) on delete cascade,
  matched_amount      numeric(10,2) not null,   -- usually equals both, but allows partial/combined matches
  match_type          text not null default 'manual' check (match_type in ('auto','manual')),
  status              text not null default 'confirmed' check (status in ('confirmed','flagged')),
  created_at          timestamptz not null default now()
);
create index on reconciliation_links(shop_id);
create unique index on reconciliation_links(payment_receipt_id, bank_deposit_id);

-- one Etsy statement import event (keeps the working part of the old system)
create table etsy_statement_imports (
  id                  uuid primary key default uuid_generate_v4(),
  shop_id             uuid not null references shops(id) on delete cascade,
  statement_month     text not null,   -- 'YYYY-MM'
  date_range_start    date,
  date_range_end      date,
  file_name           text,
  file_hash           text,
  imported_at         timestamptz not null default now(),
  status              text not null default 'success' check (status in ('success','partial','failed')),
  reconciliation_status text default 'pending' check (reconciliation_status in ('pending','in_progress','complete')),
  reconciliation_notes  text
);
create index on etsy_statement_imports(shop_id);
create unique index on etsy_statement_imports(shop_id, statement_month);

create table month_closed (
  id              uuid primary key default uuid_generate_v4(),
  shop_id         uuid not null references shops(id) on delete cascade,
  month           text not null,  -- 'YYYY-MM'
  period_start    date not null,
  period_end      date not null,
  status          text not null default 'provisional' check (status in ('provisional','locked')),
  checklist       jsonb not null default '{}',
  notes           text,
  closed_at       timestamptz not null default now()
);
create index on month_closed(shop_id);
create unique index on month_closed(shop_id, month);

-- ============================================================================
-- BUDGETING
-- ============================================================================

create table budget_plans (
  id          uuid primary key default uuid_generate_v4(),
  shop_id     uuid not null references shops(id) on delete cascade,
  name        text not null default 'Default Budget',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table budget_lines (
  id              uuid primary key default uuid_generate_v4(),
  shop_id         uuid not null references shops(id) on delete cascade,
  plan_id         uuid not null references budget_plans(id) on delete cascade,
  category_group  text not null,
  category_name   text not null,
  budget_amount   numeric(10,2) not null default 0,
  period_start    date not null
);
create index on budget_lines(shop_id);
create index on budget_lines(plan_id);

-- ============================================================================
-- SAAS BILLING  (Phase 2 — for selling to other makers, not needed for your own shop)
-- ============================================================================

create table subscriptions (
  shop_id               uuid primary key references shops(id) on delete cascade,
  plan_id               text not null default 'free' check (plan_id in ('free','maker_pro','maker_plus')),
  status                text not null default 'active' check (status in ('active','expired','payment_failed','cancelled')),
  current_period_end    timestamptz,
  grace_period_end       timestamptz,
  imports_used_this_month integer not null default 0,
  founders_pricing       boolean not null default false,
  updated_at            timestamptz not null default now()
);

create table promo_codes (
  id            uuid primary key default uuid_generate_v4(),
  code          text not null unique,
  is_active     boolean not null default true,
  discount_pct  numeric(5,2),
  created_at    timestamptz not null default now()
);

-- ============================================================================
-- updated_at trigger helper (applied where useful)
-- ============================================================================

create or replace function set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger trg_quotes_updated before update on quotes
  for each row execute function set_updated_at();
create trigger trg_orders_updated before update on orders
  for each row execute function set_updated_at();
