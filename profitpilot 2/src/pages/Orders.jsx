import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { entities } from '@/lib/entities';
import { useAuth } from '@/lib/AuthContext';
import { formatCurrency } from '@/lib/profitCalculator';
import { Plus, X, Trash2 } from 'lucide-react';

const STATUS_OPTIONS = ['pending', 'paid', 'shipped', 'completed', 'refunded', 'cancelled'];
const CHANNEL_OPTIONS = ['etsy', 'custom', 'square', 'other'];

function emptyOrder() {
  return {
    channel: 'etsy',
    external_order_id: '',
    sale_date: new Date().toISOString().split('T')[0],
    sku: '',
    product_name: '',
    quantity: 1,
    gross_total: 0,
    shipping_charged: 0,
    discounts: 0,
    refunds: 0,
    sales_tax: 0,
    etsy_fees: 0,
    processing_fees: 0,
    net_payout: 0,
    status: 'pending',
    notes: '',
    customer_id: null,
  };
}

export default function Orders() {
  const { shop } = useAuth();
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formData, setFormData] = useState(emptyOrder());
  const [channelFilter, setChannelFilter] = useState('all');

  const { data: orders = [] } = useQuery({
    queryKey: ['orders', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.Order.filter({ shop_id: shop.id }, '-sale_date'),
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['customers', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.Customer.filter({ shop_id: shop.id }),
  });

  const filteredOrders = channelFilter === 'all' ? orders : orders.filter((o) => o.channel === channelFilter);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const netPayout =
        (parseFloat(formData.gross_total) || 0) +
        (parseFloat(formData.shipping_charged) || 0) -
        (parseFloat(formData.discounts) || 0) -
        (parseFloat(formData.refunds) || 0) -
        (parseFloat(formData.etsy_fees) || 0) -
        (parseFloat(formData.processing_fees) || 0);
      const payload = { ...formData, net_payout: netPayout };
      if (editing) return entities.Order.update(editing.id, payload);
      return entities.Order.create({ ...payload, shop_id: shop.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      closeForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => entities.Order.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['orders'] }),
  });

  const openNew = () => { setEditing(null); setFormData(emptyOrder()); setFormOpen(true); };
  const openEdit = (o) => { setEditing(o); setFormData({ ...emptyOrder(), ...o }); setFormOpen(true); };
  const closeForm = () => { setFormOpen(false); setEditing(null); setFormData(emptyOrder()); };

  const totals = filteredOrders.reduce(
    (acc, o) => ({
      gross: acc.gross + (parseFloat(o.gross_total) || 0),
      net: acc.net + (parseFloat(o.net_payout) || 0),
    }),
    { gross: 0, net: 0 }
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-3xl" style={{ color: '#2B2420' }}>Orders</h1>
        <button
          onClick={openNew}
          className="flex items-center gap-1.5 px-3 py-2 rounded font-mono text-sm text-white"
          style={{ background: '#8B5E3C' }}
        >
          <Plus size={15} /> New order
        </button>
      </div>

      <div className="flex gap-2 mb-4">
        {['all', ...CHANNEL_OPTIONS].map((c) => (
          <button
            key={c}
            onClick={() => setChannelFilter(c)}
            className={`font-mono text-xs px-3 py-1.5 rounded-full border ${
              channelFilter === c ? 'bg-clay text-white border-clay' : 'border-line text-stone-500'
            }`}
            style={channelFilter === c ? { background: '#8B5E3C', borderColor: '#8B5E3C' } : {}}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4 mb-5">
        <div className="bg-white border border-line rounded-lg p-4">
          <p className="font-mono text-xs text-stone-500">Gross total</p>
          <p className="font-display text-2xl">{formatCurrency(totals.gross)}</p>
        </div>
        <div className="bg-white border border-line rounded-lg p-4">
          <p className="font-mono text-xs text-stone-500">Net payout</p>
          <p className="font-display text-2xl">{formatCurrency(totals.net)}</p>
        </div>
      </div>

      <div className="bg-white border border-line rounded-lg divide-y divide-line">
        {filteredOrders.length === 0 && (
          <p className="font-mono text-sm text-stone-500 p-10 text-center">No orders in this view.</p>
        )}
        {filteredOrders.map((o) => (
          <div key={o.id} className="flex items-center justify-between px-5 py-4">
            <div>
              <p className="font-mono text-xs text-stone-400">{o.sale_date} · {o.channel}</p>
              <p className="font-medium" style={{ color: '#2B2420' }}>{o.product_name}</p>
            </div>
            <div className="flex items-center gap-4">
              <span className="font-mono text-xs px-2 py-1 rounded-full bg-sand text-stone-600">{o.status}</span>
              <span className="font-semibold">{formatCurrency(o.net_payout || 0)}</span>
              <button onClick={() => openEdit(o)} className="font-mono text-xs underline text-stone-500">Edit</button>
              <button onClick={() => deleteMutation.mutate(o.id)}>
                <Trash2 size={15} className="text-red-400" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 py-8 overflow-y-auto" onClick={closeForm}>
          <div className="bg-white rounded-lg p-6 w-full max-w-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-2xl">{editing ? 'Edit order' : 'New order'}</h2>
              <button onClick={closeForm}><X size={20} className="text-stone-400" /></button>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <select
                value={formData.channel}
                onChange={(e) => setFormData({ ...formData, channel: e.target.value })}
                className="border border-line rounded px-3 py-2 font-mono text-sm"
              >
                {CHANNEL_OPTIONS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="border border-line rounded px-3 py-2 font-mono text-sm"
              >
                {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <input
                type="date" value={formData.sale_date}
                onChange={(e) => setFormData({ ...formData, sale_date: e.target.value })}
                className="border border-line rounded px-3 py-2 font-mono text-sm"
              />
              <input
                placeholder="Order ID / reference"
                value={formData.external_order_id}
                onChange={(e) => setFormData({ ...formData, external_order_id: e.target.value })}
                className="border border-line rounded px-3 py-2 font-mono text-sm"
              />
              <input
                placeholder="Product name"
                value={formData.product_name}
                onChange={(e) => setFormData({ ...formData, product_name: e.target.value })}
                className="border border-line rounded px-3 py-2 font-mono text-sm col-span-2"
              />
              <select
                value={formData.customer_id || ''}
                onChange={(e) => setFormData({ ...formData, customer_id: e.target.value || null })}
                className="border border-line rounded px-3 py-2 font-mono text-sm col-span-2"
              >
                <option value="">No customer linked</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-4">
              {[
                ['gross_total', 'Gross total'],
                ['shipping_charged', 'Shipping charged'],
                ['discounts', 'Discounts'],
                ['refunds', 'Refunds'],
                ['sales_tax', 'Sales tax'],
                ['etsy_fees', 'Etsy fees'],
                ['processing_fees', 'Processing fees'],
              ].map(([field, label]) => (
                <div key={field}>
                  <p className="font-mono text-[10px] text-stone-500 mb-1">{label}</p>
                  <input
                    type="number"
                    value={formData[field]}
                    onChange={(e) => setFormData({ ...formData, [field]: e.target.value })}
                    className="border border-line rounded px-2 py-1.5 font-mono text-sm w-full"
                  />
                </div>
              ))}
            </div>

            <textarea
              placeholder="Notes"
              value={formData.notes || ''}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full border border-line rounded px-3 py-2 font-mono text-sm mb-4"
              rows={2}
            />

            <button
              onClick={() => saveMutation.mutate()}
              disabled={!formData.product_name || saveMutation.isPending}
              className="w-full py-2.5 rounded font-mono text-sm text-white disabled:opacity-50"
              style={{ background: '#8B5E3C' }}
            >
              {saveMutation.isPending ? 'Saving…' : 'Save order'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
