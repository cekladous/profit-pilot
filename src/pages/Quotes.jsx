import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { entities } from '@/lib/entities';
import { useAuth } from '@/lib/AuthContext';
import { calculateProfit, formatCurrency } from '@/lib/profitCalculator';
import { Plus, Trash2, X, FileText } from 'lucide-react';

function emptyQuote() {
  return {
    quote_number: `Q-${Date.now().toString().slice(-6)}`,
    project_name: '',
    customer_id: null,
    customer_name: '',
    customer_email: '',
    customer_phone: '',
    status: 'Draft',
    notes: '',
    materials: [],
    machines: [],
    design_hours: 0,
    design_minutes: 0,
    design_rate: 0,
    manual_labor_hours: 0,
    manual_labor_minutes: 0,
    manual_labor_rate: 95,
    shipping_cost: 0,
    payment_method: 'etsy',
    advertising_type: 'none',
    advertising_value: 0,
    share_save_enabled: false,
    share_save_discount: 10,
    share_save_discount_type: 'percent',
    share_save_fee_rate: 4,
  };
}

export default function Quotes() {
  const { shop } = useAuth();
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formData, setFormData] = useState(emptyQuote());

  const { data: quotes = [] } = useQuery({
    queryKey: ['quotes', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.Quote.filter({ shop_id: shop.id }, '-created_at'),
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['customers', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.Customer.filter({ shop_id: shop.id }),
  });

  const { data: settingsRows } = useQuery({
    queryKey: ['settings', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.Settings.filter({ shop_id: shop.id }),
  });
  const settings = settingsRows?.[0];

  // ---- Live pricing calculation, mirrors the original Base44 QuoteFormDialog ----
  const materialsTotal = (formData.materials || []).reduce(
    (sum, m) => sum + (parseFloat(m.cost) || 0) * (parseFloat(m.qty) || 1), 0
  );
  const machinesTotal = (formData.machines || []).reduce((sum, m) => {
    const hours = (parseFloat(m.hours) || 0) + (parseFloat(m.minutes) || 0) / 60;
    return sum + hours * (parseFloat(m.rate) || 0);
  }, 0);
  const designCost =
    ((parseFloat(formData.design_hours) || 0) + (parseFloat(formData.design_minutes) || 0) / 60) *
    (parseFloat(formData.design_rate) || 0);
  const laborCost =
    ((parseFloat(formData.manual_labor_hours) || 0) + (parseFloat(formData.manual_labor_minutes) || 0) / 60) *
    (parseFloat(formData.manual_labor_rate) || 0);

  const laborAndMachineRevenue = laborCost + designCost + machinesTotal;
  const shippingCost = parseFloat(formData.shipping_cost) || 0;
  const costOfGoods = materialsTotal + shippingCost;
  const subtotalBeforeMarkup = costOfGoods + laborAndMachineRevenue;
  const markupPct = settings?.default_markup || 0;
  const salesPrice = subtotalBeforeMarkup * (1 + markupPct / 100);

  const profitResult = useMemo(() => {
    if (!settings) return null;
    return calculateProfit(
      {
        sales_price: salesPrice,
        shipping_charged: 0,
        cost_of_goods: costOfGoods,
        shipping_cost: 0,
        payment_method: formData.payment_method,
        advertising_type: formData.advertising_type,
        advertising_value: formData.advertising_value,
        share_save_enabled: formData.share_save_enabled,
        share_save_discount: formData.share_save_discount,
        share_save_discount_type: formData.share_save_discount_type,
        share_save_fee_rate: formData.share_save_fee_rate,
      },
      settings
    );
  }, [salesPrice, costOfGoods, formData, settings]);

  const grandTotal = profitResult ? salesPrice : subtotalBeforeMarkup;

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = { ...formData, total: grandTotal };
      if (editing) return entities.Quote.update(editing.id, payload);
      return entities.Quote.create({ ...payload, shop_id: shop.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quotes'] });
      closeForm();
    },
  });

  const convertMutation = useMutation({
    mutationFn: async (quote) => {
      const order = await entities.Order.create({
        shop_id: shop.id,
        channel: 'custom',
        external_order_id: `QUOTE-${quote.quote_number}`,
        sale_date: new Date().toISOString().split('T')[0],
        product_name: quote.project_name,
        gross_total: quote.total,
        net_payout: quote.total,
        status: 'pending',
        customer_id: quote.customer_id,
        quote_id: quote.id,
        notes: `Converted from Quote #${quote.quote_number}`,
      });
      await entities.Quote.update(quote.id, { status: 'Converted', converted_to_order_id: order.id });
      return order;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quotes'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => entities.Quote.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['quotes'] }),
  });

  const openNew = () => { setEditing(null); setFormData(emptyQuote()); setFormOpen(true); };
  const openEdit = (q) => { setEditing(q); setFormData({ ...emptyQuote(), ...q }); setFormOpen(true); };
  const closeForm = () => { setFormOpen(false); setEditing(null); setFormData(emptyQuote()); };

  const addMaterial = () =>
    setFormData((f) => ({ ...f, materials: [...(f.materials || []), { name: '', cost: 0, qty: 1 }] }));
  const updateMaterial = (i, field, value) =>
    setFormData((f) => {
      const materials = [...f.materials];
      materials[i] = { ...materials[i], [field]: value };
      return { ...f, materials };
    });
  const removeMaterial = (i) =>
    setFormData((f) => ({ ...f, materials: f.materials.filter((_, idx) => idx !== i) }));

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-3xl" style={{ color: '#2B2420' }}>Quotes</h1>
        <button
          onClick={openNew}
          className="flex items-center gap-1.5 px-3 py-2 rounded font-mono text-sm text-white"
          style={{ background: '#8B5E3C' }}
        >
          <Plus size={15} /> New quote
        </button>
      </div>

      <div className="bg-white border border-line rounded-lg divide-y divide-line">
        {quotes.length === 0 && (
          <p className="font-mono text-sm text-stone-500 p-10 text-center">No quotes yet.</p>
        )}
        {quotes.map((q) => (
          <div key={q.id} className="flex items-center justify-between px-5 py-4">
            <div>
              <p className="font-mono text-xs text-stone-400">{q.quote_number}</p>
              <p className="font-medium" style={{ color: '#2B2420' }}>{q.project_name}</p>
              <p className="font-mono text-xs text-stone-500">{q.customer_name}</p>
            </div>
            <div className="flex items-center gap-4">
              <span className="font-mono text-xs px-2 py-1 rounded-full bg-sand text-stone-600">{q.status}</span>
              <span className="font-semibold">{formatCurrency(q.total || 0)}</span>
              {q.status !== 'Converted' && (
                <button
                  onClick={() => convertMutation.mutate(q)}
                  className="font-mono text-xs px-2 py-1 rounded border border-line hover:bg-sand"
                >
                  Convert to order
                </button>
              )}
              <button onClick={() => openEdit(q)} className="font-mono text-xs underline text-stone-500">Edit</button>
              <button onClick={() => deleteMutation.mutate(q.id)}>
                <Trash2 size={15} className="text-red-400" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 py-8 overflow-y-auto" onClick={closeForm}>
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-2xl flex items-center gap-2">
                <FileText size={20} /> {editing ? 'Edit quote' : 'New quote'}
              </h2>
              <button onClick={closeForm}><X size={20} className="text-stone-400" /></button>
            </div>

            <div className="grid grid-cols-2 gap-4 mb-5">
              <input
                placeholder="Project name"
                value={formData.project_name}
                onChange={(e) => setFormData({ ...formData, project_name: e.target.value })}
                className="border border-line rounded px-3 py-2 font-mono text-sm col-span-2"
              />
              <select
                value={formData.customer_id || ''}
                onChange={(e) => {
                  const c = customers.find((c) => c.id === e.target.value);
                  setFormData({
                    ...formData,
                    customer_id: c?.id || null,
                    customer_name: c?.name || '',
                    customer_email: c?.email || '',
                    customer_phone: c?.phone || '',
                  });
                }}
                className="border border-line rounded px-3 py-2 font-mono text-sm col-span-2"
              >
                <option value="">Select customer (or leave blank)</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>

            <div className="mb-5">
              <div className="flex items-center justify-between mb-2">
                <p className="font-mono text-xs uppercase tracking-wide text-stone-500">Materials</p>
                <button onClick={addMaterial} className="font-mono text-xs text-clay flex items-center gap-1">
                  <Plus size={13} /> Add
                </button>
              </div>
              {(formData.materials || []).map((m, i) => (
                <div key={i} className="grid grid-cols-[1fr_70px_90px_24px] gap-2 mb-2">
                  <input
                    placeholder="Material"
                    value={m.name}
                    onChange={(e) => updateMaterial(i, 'name', e.target.value)}
                    className="border border-line rounded px-2 py-1.5 font-mono text-sm"
                  />
                  <input
                    type="number" placeholder="qty" value={m.qty}
                    onChange={(e) => updateMaterial(i, 'qty', e.target.value)}
                    className="border border-line rounded px-2 py-1.5 font-mono text-sm"
                  />
                  <input
                    type="number" placeholder="$ cost" value={m.cost}
                    onChange={(e) => updateMaterial(i, 'cost', e.target.value)}
                    className="border border-line rounded px-2 py-1.5 font-mono text-sm"
                  />
                  <button onClick={() => removeMaterial(i)}><Trash2 size={14} className="text-red-400" /></button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-4 mb-5">
              <div>
                <p className="font-mono text-xs uppercase tracking-wide text-stone-500 mb-1">Labor hours</p>
                <input
                  type="number" value={formData.manual_labor_hours}
                  onChange={(e) => setFormData({ ...formData, manual_labor_hours: e.target.value })}
                  className="border border-line rounded px-3 py-2 font-mono text-sm w-full"
                />
              </div>
              <div>
                <p className="font-mono text-xs uppercase tracking-wide text-stone-500 mb-1">Labor rate / hr</p>
                <input
                  type="number" value={formData.manual_labor_rate}
                  onChange={(e) => setFormData({ ...formData, manual_labor_rate: e.target.value })}
                  className="border border-line rounded px-3 py-2 font-mono text-sm w-full"
                />
              </div>
              <div>
                <p className="font-mono text-xs uppercase tracking-wide text-stone-500 mb-1">Shipping cost</p>
                <input
                  type="number" value={formData.shipping_cost}
                  onChange={(e) => setFormData({ ...formData, shipping_cost: e.target.value })}
                  className="border border-line rounded px-3 py-2 font-mono text-sm w-full"
                />
              </div>
              <div>
                <p className="font-mono text-xs uppercase tracking-wide text-stone-500 mb-1">Payment method</p>
                <select
                  value={formData.payment_method}
                  onChange={(e) => setFormData({ ...formData, payment_method: e.target.value })}
                  className="border border-line rounded px-3 py-2 font-mono text-sm w-full"
                >
                  {['etsy', 'square', 'paypal', 'venmo_business', 'zelle', 'cash'].map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            </div>

            {profitResult && (
              <div className="rounded-lg p-5 mb-5" style={{ background: '#2B2420' }}>
                <p className="font-mono text-xs uppercase tracking-widest text-amber-200 mb-1">Customer price</p>
                <p className="font-display text-3xl text-white mb-3">{formatCurrency(grandTotal)}</p>
                <div className="grid grid-cols-2 gap-1 font-mono text-xs text-stone-300">
                  <span>Materials</span><span className="text-right">{formatCurrency(materialsTotal)}</span>
                  <span>Labor + design</span><span className="text-right">{formatCurrency(laborCost + designCost)}</span>
                  <span>Est. fees</span><span className="text-right">{formatCurrency(profitResult.total_fees)}</span>
                  <span className="text-emerald-400">Your profit</span>
                  <span className="text-right text-emerald-400">{formatCurrency(profitResult.profit)}</span>
                </div>
              </div>
            )}

            <button
              onClick={() => saveMutation.mutate()}
              disabled={!formData.project_name || saveMutation.isPending}
              className="w-full py-2.5 rounded font-mono text-sm text-white disabled:opacity-50"
              style={{ background: '#8B5E3C' }}
            >
              {saveMutation.isPending ? 'Saving…' : 'Save quote'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
