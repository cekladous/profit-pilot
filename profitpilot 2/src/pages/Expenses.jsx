import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { entities } from '@/lib/entities';
import { useAuth } from '@/lib/AuthContext';
import { formatCurrency } from '@/lib/profitCalculator';
import { Plus, X, Trash2 } from 'lucide-react';

const CATEGORIES = [
  { value: 'materials_supplies', label: 'Materials & Supplies' },
  { value: 'packaging_materials', label: 'Packaging Materials' },
  { value: 'tools_equipment', label: 'Tools & Equipment' },
  { value: 'advertising_marketing', label: 'Advertising & Marketing (non-Etsy)' },
  { value: 'office_general_expenses', label: 'Office / General Expenses' },
  { value: 'gas_mileage', label: 'Gas / Mileage' },
  { value: 'utilities_cell_phone', label: 'Utilities / Cell Phone' },
  { value: 'software_subscriptions', label: 'Software / Subscriptions' },
  { value: 'professional_services', label: 'Professional Services' },
  { value: 'other', label: 'Other Business Expenses' },
  { value: 'miscellaneous_expenses', label: 'Miscellaneous' },
];

function emptyExpense() {
  return {
    date: new Date().toISOString().split('T')[0],
    description: '', amount: '', category: 'miscellaneous_expenses',
    vendor: '', payment_method: '', notes: '', inventory_flag: false,
  };
}

export default function Expenses() {
  const { shop } = useAuth();
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [formData, setFormData] = useState(emptyExpense());

  const { data: expenses = [] } = useQuery({
    queryKey: ['expenses', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.Expense.filter({ shop_id: shop.id }, '-date'),
  });

  const total = useMemo(
    () => expenses.reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0),
    [expenses]
  );

  const byCategory = useMemo(() => {
    const map = {};
    for (const e of expenses) {
      map[e.category] = (map[e.category] || 0) + (parseFloat(e.amount) || 0);
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [expenses]);

  const saveMutation = useMutation({
    mutationFn: () => entities.Expense.create({ ...formData, shop_id: shop.id, is_categorized: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      setFormOpen(false);
      setFormData(emptyExpense());
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => entities.Expense.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['expenses'] }),
  });

  const categoryLabel = (val) => CATEGORIES.find((c) => c.value === val)?.label || val;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-3xl" style={{ color: '#2B2420' }}>Expenses</h1>
        <button onClick={() => setFormOpen(true)} className="flex items-center gap-1.5 px-3 py-2 rounded font-mono text-sm text-white" style={{ background: '#8B5E3C' }}>
          <Plus size={15} /> New expense
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-5">
        <div className="bg-white border border-line rounded-lg p-4">
          <p className="font-mono text-xs text-stone-500">Total expenses</p>
          <p className="font-display text-2xl">{formatCurrency(total)}</p>
        </div>
        <div className="bg-white border border-line rounded-lg p-4">
          <p className="font-mono text-xs text-stone-500 mb-1">Top category</p>
          <p className="font-mono text-sm">{byCategory[0] ? categoryLabel(byCategory[0][0]) : '—'}</p>
        </div>
      </div>

      <div className="bg-white border border-line rounded-lg divide-y divide-line">
        {expenses.length === 0 && <p className="font-mono text-sm text-stone-500 p-10 text-center">No expenses logged yet.</p>}
        {expenses.map((e) => (
          <div key={e.id} className="flex items-center justify-between px-5 py-4">
            <div>
              <p className="font-mono text-xs text-stone-400">{e.date} · {categoryLabel(e.category)}</p>
              <p className="font-medium" style={{ color: '#2B2420' }}>{e.description}</p>
              {e.vendor && <p className="font-mono text-xs text-stone-500">{e.vendor}</p>}
            </div>
            <div className="flex items-center gap-4">
              <span className="font-semibold">{formatCurrency(e.amount)}</span>
              <button onClick={() => deleteMutation.mutate(e.id)}><Trash2 size={15} className="text-red-400" /></button>
            </div>
          </div>
        ))}
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" onClick={() => setFormOpen(false)}>
          <div className="bg-white rounded-lg p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl">New expense</h2>
              <button onClick={() => setFormOpen(false)}><X size={18} className="text-stone-400" /></button>
            </div>
            <div className="space-y-3">
              <input type="date" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              <input placeholder="Description" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              <input type="number" placeholder="Amount" value={formData.amount} onChange={(e) => setFormData({ ...formData, amount: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              <select value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm">
                {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
              <input placeholder="Vendor" value={formData.vendor} onChange={(e) => setFormData({ ...formData, vendor: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              <label className="flex items-center gap-2 font-mono text-sm">
                <input type="checkbox" checked={formData.inventory_flag} onChange={(e) => setFormData({ ...formData, inventory_flag: e.target.checked })} />
                This was an inventory/material purchase
              </label>
            </div>
            <button onClick={() => saveMutation.mutate()} disabled={!formData.description || !formData.amount} className="w-full mt-5 py-2.5 rounded font-mono text-sm text-white disabled:opacity-50" style={{ background: '#8B5E3C' }}>
              Save
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
