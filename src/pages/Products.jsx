import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { entities } from '@/lib/entities';
import { useAuth } from '@/lib/AuthContext';
import { formatCurrency } from '@/lib/profitCalculator';
import { Plus, X, Trash2 } from 'lucide-react';

const EMPTY = {
  sku: '', name: '', area_per_unit: '', laser_minutes_per_unit: '',
  packaging_cost: '', active: true, notes: '',
};

export default function Products() {
  const { shop } = useAuth();
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formData, setFormData] = useState(EMPTY);

  const { data: products = [] } = useQuery({
    queryKey: ['products', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.Product.filter({ shop_id: shop.id }, '-created_at'),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing) return entities.Product.update(editing.id, formData);
      return entities.Product.create({ ...formData, shop_id: shop.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      closeForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => entities.Product.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['products'] }),
  });

  const openNew = () => { setEditing(null); setFormData(EMPTY); setFormOpen(true); };
  const openEdit = (p) => { setEditing(p); setFormData({ ...EMPTY, ...p }); setFormOpen(true); };
  const closeForm = () => { setFormOpen(false); setEditing(null); setFormData(EMPTY); };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-3xl" style={{ color: '#2B2420' }}>Products</h1>
        <button onClick={openNew} className="flex items-center gap-1.5 px-3 py-2 rounded font-mono text-sm text-white" style={{ background: '#8B5E3C' }}>
          <Plus size={15} /> New product
        </button>
      </div>

      <div className="bg-white border border-line rounded-lg divide-y divide-line">
        {products.length === 0 && <p className="font-mono text-sm text-stone-500 p-10 text-center">No products yet.</p>}
        {products.map((p) => (
          <div key={p.id} className="flex items-center justify-between px-5 py-4">
            <div>
              <p className="font-mono text-xs text-stone-400">{p.sku}</p>
              <p className="font-medium" style={{ color: '#2B2420' }}>{p.name}</p>
            </div>
            <div className="flex items-center gap-4">
              <span className="font-mono text-xs">{formatCurrency(p.packaging_cost || 0)} packaging</span>
              <span className={`font-mono text-xs px-2 py-1 rounded-full ${p.active ? 'bg-emerald-100 text-emerald-700' : 'bg-stone-100 text-stone-500'}`}>
                {p.active ? 'active' : 'inactive'}
              </span>
              <button onClick={() => openEdit(p)} className="font-mono text-xs underline text-stone-500">Edit</button>
              <button onClick={() => deleteMutation.mutate(p.id)}><Trash2 size={15} className="text-red-400" /></button>
            </div>
          </div>
        ))}
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" onClick={closeForm}>
          <div className="bg-white rounded-lg p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl">{editing ? 'Edit product' : 'New product'}</h2>
              <button onClick={closeForm}><X size={18} className="text-stone-400" /></button>
            </div>
            <div className="space-y-3">
              <input placeholder="SKU" value={formData.sku} onChange={(e) => setFormData({ ...formData, sku: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              <input placeholder="Name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              <input type="number" placeholder="Area per unit" value={formData.area_per_unit} onChange={(e) => setFormData({ ...formData, area_per_unit: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              <input type="number" placeholder="Laser minutes per unit" value={formData.laser_minutes_per_unit} onChange={(e) => setFormData({ ...formData, laser_minutes_per_unit: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              <input type="number" placeholder="Packaging cost" value={formData.packaging_cost} onChange={(e) => setFormData({ ...formData, packaging_cost: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              <label className="flex items-center gap-2 font-mono text-sm">
                <input type="checkbox" checked={formData.active} onChange={(e) => setFormData({ ...formData, active: e.target.checked })} />
                Active
              </label>
              <textarea placeholder="Notes" value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" rows={2} />
            </div>
            <button onClick={() => saveMutation.mutate()} disabled={!formData.name} className="w-full mt-5 py-2.5 rounded font-mono text-sm text-white disabled:opacity-50" style={{ background: '#8B5E3C' }}>
              Save
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
