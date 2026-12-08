import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { entities } from '@/lib/entities';
import { useAuth } from '@/lib/AuthContext';
import { formatCurrency } from '@/lib/profitCalculator';
import { startOfMonth, format } from 'date-fns';

export default function Dashboard() {
  const { shop } = useAuth();

  const { data: orders = [] } = useQuery({
    queryKey: ['orders', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.Order.filter({ shop_id: shop.id }),
  });
  const { data: quotes = [] } = useQuery({
    queryKey: ['quotes', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.Quote.filter({ shop_id: shop.id }),
  });
  const { data: expenses = [] } = useQuery({
    queryKey: ['expenses', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.Expense.filter({ shop_id: shop.id }),
  });
  const { data: receipts = [] } = useQuery({
    queryKey: ['payment_receipts', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.PaymentReceipt.filter({ shop_id: shop.id }),
  });
  const { data: links = [] } = useQuery({
    queryKey: ['reconciliation_links', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.ReconciliationLink.filter({ shop_id: shop.id }),
  });

  const monthStart = format(startOfMonth(new Date()), 'yyyy-MM-dd');

  const stats = useMemo(() => {
    const monthOrders = orders.filter((o) => o.sale_date >= monthStart);
    const monthExpenses = expenses.filter((e) => e.date >= monthStart);
    const revenue = monthOrders.reduce((s, o) => s + (parseFloat(o.net_payout) || 0), 0);
    const spend = monthExpenses.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0);
    const pendingQuotes = quotes.filter((q) => q.status === 'Draft' || q.status === 'Sent').length;
    const linkedIds = new Set(links.map((l) => l.payment_receipt_id));
    const unmatched = receipts.filter((r) => !linkedIds.has(r.id)).length;
    return { revenue, spend, profit: revenue - spend, pendingQuotes, unmatched };
  }, [orders, expenses, quotes, receipts, links, monthStart]);

  return (
    <div>
      <h1 className="font-display text-3xl mb-6" style={{ color: '#2B2420' }}>Dashboard</h1>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <Card label="Revenue this month" value={formatCurrency(stats.revenue)} />
        <Card label="Expenses this month" value={formatCurrency(stats.spend)} />
        <Card label="Net profit" value={formatCurrency(stats.profit)} highlight={stats.profit >= 0} />
        <Card label="Unmatched payments" value={stats.unmatched} alert={stats.unmatched > 0} />
      </div>

      <div className="bg-white border border-line rounded-lg p-5">
        <p className="font-mono text-sm text-stone-600">
          {stats.pendingQuotes > 0
            ? `You have ${stats.pendingQuotes} quote${stats.pendingQuotes === 1 ? '' : 's'} waiting on a customer response.`
            : 'No quotes waiting on a response right now.'}
        </p>
      </div>
    </div>
  );
}

function Card({ label, value, highlight, alert }) {
  return (
    <div className="bg-white border border-line rounded-lg p-4">
      <p className="font-mono text-xs text-stone-500">{label}</p>
      <p
        className="font-display text-2xl"
        style={{ color: alert ? '#B45309' : highlight === false ? '#B91C1C' : '#2B2420' }}
      >
        {value}
      </p>
    </div>
  );
}
