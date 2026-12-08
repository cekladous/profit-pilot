-- ============================================================================
-- Row Level Security — run this AFTER schema.sql
-- ============================================================================
-- Why this matters: without RLS, anyone with your Supabase anon key (which is
-- public, sent to every browser) could query any shop's data directly.
-- RLS makes Postgres itself enforce "you can only see/edit your own shop's
-- rows", no matter what the frontend code does or fails to do.
--
-- Pattern used throughout: a shop's rows are identified by shop_id, and we
-- look up the shop_id belonging to the currently authenticated user via
-- their email (stored in shops.owner_email, matched against auth.email()).
-- ============================================================================

create or replace function current_shop_id() returns uuid as $$
  select id from shops where owner_email = auth.email() limit 1;
$$ language sql stable security definer;

-- helper macro pattern applied to every business table:
--   enable row level security;
--   create policy "shop isolation" on <table>
--     using (shop_id = current_shop_id())
--     with check (shop_id = current_shop_id());

alter table shops enable row level security;
create policy "users see only their own shop row" on shops
  using (owner_email = auth.email());

alter table settings enable row level security;
create policy "shop isolation" on settings
  using (shop_id = current_shop_id()) with check (shop_id = current_shop_id());

alter table customers enable row level security;
create policy "shop isolation" on customers
  using (shop_id = current_shop_id()) with check (shop_id = current_shop_id());

alter table machines enable row level security;
create policy "shop isolation" on machines
  using (shop_id = current_shop_id()) with check (shop_id = current_shop_id());

alter table material_types enable row level security;
create policy "shop isolation" on material_types
  using (shop_id = current_shop_id()) with check (shop_id = current_shop_id());

alter table products enable row level security;
create policy "shop isolation" on products
  using (shop_id = current_shop_id()) with check (shop_id = current_shop_id());

alter table inventory_items enable row level security;
create policy "shop isolation" on inventory_items
  using (shop_id = current_shop_id()) with check (shop_id = current_shop_id());

alter table inventory_transactions enable row level security;
create policy "shop isolation" on inventory_transactions
  using (shop_id = current_shop_id()) with check (shop_id = current_shop_id());

alter table quotes enable row level security;
create policy "shop isolation" on quotes
  using (shop_id = current_shop_id()) with check (shop_id = current_shop_id());

alter table jobs enable row level security;
create policy "shop isolation" on jobs
  using (shop_id = current_shop_id()) with check (shop_id = current_shop_id());

alter table job_orders enable row level security;
create policy "shop isolation via job" on job_orders
  using (job_id in (select id from jobs where shop_id = current_shop_id()));

alter table orders enable row level security;
create policy "shop isolation" on orders
  using (shop_id = current_shop_id()) with check (shop_id = current_shop_id());

alter table order_fees enable row level security;
create policy "shop isolation" on order_fees
  using (shop_id = current_shop_id()) with check (shop_id = current_shop_id());

alter table expenses enable row level security;
create policy "shop isolation" on expenses
  using (shop_id = current_shop_id()) with check (shop_id = current_shop_id());

alter table payment_receipts enable row level security;
create policy "shop isolation" on payment_receipts
  using (shop_id = current_shop_id()) with check (shop_id = current_shop_id());

alter table bank_deposits enable row level security;
create policy "shop isolation" on bank_deposits
  using (shop_id = current_shop_id()) with check (shop_id = current_shop_id());

alter table reconciliation_links enable row level security;
create policy "shop isolation" on reconciliation_links
  using (shop_id = current_shop_id()) with check (shop_id = current_shop_id());

alter table etsy_statement_imports enable row level security;
create policy "shop isolation" on etsy_statement_imports
  using (shop_id = current_shop_id()) with check (shop_id = current_shop_id());

alter table month_closed enable row level security;
create policy "shop isolation" on month_closed
  using (shop_id = current_shop_id()) with check (shop_id = current_shop_id());

alter table budget_plans enable row level security;
create policy "shop isolation" on budget_plans
  using (shop_id = current_shop_id()) with check (shop_id = current_shop_id());

alter table budget_lines enable row level security;
create policy "shop isolation" on budget_lines
  using (shop_id = current_shop_id()) with check (shop_id = current_shop_id());

alter table subscriptions enable row level security;
create policy "shop isolation" on subscriptions
  using (shop_id = current_shop_id()) with check (shop_id = current_shop_id());

-- promo_codes are intentionally NOT shop-scoped (they're shop-issued discount
-- codes meant to be redeemable by checking signup flows, not per-tenant data)
alter table promo_codes enable row level security;
create policy "anyone can read active codes" on promo_codes
  for select using (is_active = true);
