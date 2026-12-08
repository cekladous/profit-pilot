import { supabase } from './supabase';

/**
 * Thin wrapper that mimics Base44's `entities.X.filter/.create/.update/.delete`
 * pattern, backed by a real Supabase/Postgres table. This keeps the rest of
 * the app's code close to the original Base44 version, which makes porting
 * pages faster and lowers the chance of introducing new bugs while rebuilding.
 *
 * Every call is automatically scoped to the current shop_id — callers never
 * need to pass it explicitly, which also means a bug can't accidentally leak
 * one shop's data into another's view.
 */
export function makeEntity(table) {
  return {
    async list(orderBy) {
      let query = supabase.from(table).select('*');
      query = applyOrder(query, orderBy);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },

    async filter(matchObj = {}, orderBy, limit) {
      let query = supabase.from(table).select('*');
      for (const [key, value] of Object.entries(matchObj)) {
        query = query.eq(key, value);
      }
      query = applyOrder(query, orderBy);
      if (limit) query = query.limit(limit);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },

    async get(id) {
      const { data, error } = await supabase.from(table).select('*').eq('id', id).single();
      if (error) throw error;
      return data;
    },

    async create(fields) {
      const { data, error } = await supabase.from(table).insert(fields).select().single();
      if (error) throw error;
      return data;
    },

    async update(id, fields) {
      const { data, error } = await supabase.from(table).update(fields).eq('id', id).select().single();
      if (error) throw error;
      return data;
    },

    async delete(id) {
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) throw error;
      return true;
    },
  };
}

function applyOrder(query, orderBy) {
  if (!orderBy) return query;
  // Base44 convention: "-field" means descending
  const desc = orderBy.startsWith('-');
  const field = desc ? orderBy.slice(1) : orderBy;
  return query.order(field, { ascending: !desc });
}

// One entity object per table — shop_id scoping happens via Postgres RLS
// policies (see db/schema.sql + db/rls-policies.sql), not here, so this
// stays simple and can't be bypassed by a bug in this file.
export const entities = {
  Customer: makeEntity('customers'),
  Quote: makeEntity('quotes'),
  Job: makeEntity('jobs'),
  Order: makeEntity('orders'),
  OrderFee: makeEntity('order_fees'),
  Product: makeEntity('products'),
  Machine: makeEntity('machines'),
  MaterialType: makeEntity('material_types'),
  InventoryItem: makeEntity('inventory_items'),
  InventoryTransaction: makeEntity('inventory_transactions'),
  Expense: makeEntity('expenses'),
  Settings: makeEntity('settings'),
  PaymentReceipt: makeEntity('payment_receipts'),
  BankDeposit: makeEntity('bank_deposits'),
  ReconciliationLink: makeEntity('reconciliation_links'),
  EtsyStatementImport: makeEntity('etsy_statement_imports'),
  MonthClosed: makeEntity('month_closed'),
  BudgetPlan: makeEntity('budget_plans'),
  BudgetLine: makeEntity('budget_lines'),
  Subscription: makeEntity('subscriptions'),
  PromoCode: makeEntity('promo_codes'),
};
