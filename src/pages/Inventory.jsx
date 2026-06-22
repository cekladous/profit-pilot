import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { entities } from '@/lib/entities';
import { useAuth } from '@/lib/AuthContext';
import { Plus, X, AlertTriangle, Trash2 } from 'lucide-react';

const EMPTY_ITEM = { material_name: '', quantity_on_hand: 0, reorder_level: 0, reorder_quantity: 0, average_cost: 0 };

export default function Inventory() {
  const { shop } = useAuth();
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(null);
  const [adjustAmount, setAdjustAmount] = useState('');
  const [formData, setFormData] = useState(EMPTY_ITEM);

  const { data: items = [] } = useQuery({
    queryKey: ['inventory', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.InventoryItem.filter({ shop_id: shop.id }, '-last_updated'),
  });

  const createMutation = useMutation({
    mutationFn: () => entities.InventoryItem.create({ ...formData, shop_id: shop.id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      setFormOpen(false);
      setFormData(EMPTY_ITEM);
    },
  });

  const adjustMutation = useMutation({
    mutationFn: async ({ item, delta }) => {
      await entities.InventoryTransaction.create({
        shop_id: shop.id,
        inventory_item_id: item.id,
        quantity_change: delta,
        transaction_type: delta >= 0 ? 'purchase' : 'usage',
        transaction_date: new Date().toISOString().split('T')[0],
      });
      return entities.InventoryItem.update(item.id, {
        quantity_on_hand: (parseFloat(item.quantity_on_hand) || 0) + delta,
        last_updated: new Date().toISOString(),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      setAdjustOpen(null);
      setAdjustAmount('');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => entities.InventoryItem.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['inventory'] }),
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-3xl" style={{ color: '#2B2420' }}>Inventory</h1>
        <button onClick={() => setFormOpen(true)} className="flex items-center gap-1.5 px-3 py-2 rounded font-mono text-sm text-white" style={{ background: '#8B5E3C' }}>
          <Plus size={15} /> New material
        </button>
      </div>

      <div className="bg-white border border-line rounded-lg divide-y divide-line">
        {items.length === 0 && <p className="font-mono text-sm text-stone-500 p-10 text-center">No materials tracked yet.</p>}
        {items.map((item) => {
          const low = parseFloat(item.quantity_on_hand) <= parseFloat(item.reorder_level);
          return (
            <div key={item.id} className="flex items-center justify-between px-5 py-4">
              <div className="flex items-center gap-2">
                {low && <AlertTriangle size={15} className="text-amber-500" />}
                <div>
                  <p className="font-medium" style={{ color: '#2B2420' }}>{item.material_name}</p>
                  <p className="font-mono text-xs text-stone-500">Reorder at {item.reorder_level}</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-mono text-sm">{item.quantity_on_hand} on hand</span>
                <button onClick={() => setAdjustOpen(item)} className="font-mono text-xs underline text-stone-500">Adjust</button>
                <button onClick={() => deleteMutation.mutate(item.id)}><Trash2 size={15} className="text-red-400" /></button>
              </div>
            </div>
          );
        })}
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" onClick={() => setFormOpen(false)}>
          <div className="bg-white rounded-lg p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl">New material</h2>
              <button onClick={() => setFormOpen(false)}><X size={18} className="text-stone-400" /></button>
            </div>
            <div className="space-y-3">
              <input placeholder="Material name" value={formData.material_name} onChange={(e) => setFormData({ ...formData, material_name: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              <input type="number" placeholder="Starting quantity" value={formData.quantity_on_hand} onChange={(e) => setFormData({ ...formData, quantity_on_hand: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              <input type="number" placeholder="Reorder level" value={formData.reorder_level} onChange={(e) => setFormData({ ...formData, reorder_level: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              <input type="number" placeholder="Reorder quantity" value={formData.reorder_quantity} onChange={(e) => setFormData({ ...formData, reorder_quantity: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
            </div>
            <button onClick={() => createMutation.mutate()} disabled={!formData.material_name} className="w-full mt-5 py-2.5 rounded font-mono text-sm text-white disabled:opacity-50" style={{ background: '#8B5E3C' }}>
              Save
            </button>
          </div>
        </div>
      )}

      {adjustOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" onClick={() => setAdjustOpen(null)}>
          <div className="bg-white rounded-lg p-6 w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-display text-xl mb-1">{adjustOpen.material_name}</h2>
            <p className="font-mono text-xs text-stone-500 mb-4">Currently {adjustOpen.quantity_on_hand} on hand</p>
            <input
              type="number"
              placeholder="+10 or -5"
              value={adjustAmount}
              onChange={(e) => setAdjustAmount(e.target.value)}
              className="w-full border border-line rounded px-3 py-2 font-mono text-sm mb-4"
            />
            <button
              onClick={() => adjustMutation.mutate({ item: adjustOpen, delta: parseFloat(adjustAmount) || 0 })}
              disabled={!adjustAmount}
              className="w-full py-2.5 rounded font-mono text-sm text-white disabled:opacity-50"
              style={{ background: '#8B5E3C' }}
            >
              Apply adjustment
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
