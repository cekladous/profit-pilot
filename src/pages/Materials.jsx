import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { entities } from '@/lib/entities';
import { useAuth } from '@/lib/AuthContext';
import { formatCurrency } from '@/lib/profitCalculator';
import { Plus, X, Trash2, AlertTriangle } from 'lucide-react';

const CATEGORIES = ['wood', 'acrylic', 'leather', 'metal', 'fabric', 'paper', 'other'];

function emptyMaterial() {
  return {
    name: '', category: 'wood', thickness: '', default_width: '', default_height: '',
    cost_per_sheet: '', supplier: '', low_stock_threshold: 5, notes: '',
  };
}

export default function Materials() {
  const { shop } = useAuth();
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formData, setFormData] = useState(emptyMaterial());

  const { data: materials = [] } = useQuery({
    queryKey: ['material_types', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.MaterialType.filter({ shop_id: shop.id }, '-created_at'),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing) return entities.MaterialType.update(editing.id, formData);
      return entities.MaterialType.create({ ...formData, shop_id: shop.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['material_types'] });
      closeForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => entities.MaterialType.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['material_types'] }),
  });

  const openNew = () => { setEditing(null); setFormData(emptyMaterial()); setFormOpen(true); };
  const openEdit = (m) => { setEditing(m); setFormData({ ...emptyMaterial(), ...m }); setFormOpen(true); };
  const closeForm = () => { setFormOpen(false); setEditing(null); setFormData(emptyMaterial()); };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-3xl" style={{ color: '#2B2420' }}>Materials</h1>
        <button onClick={openNew} className="flex items-center gap-1.5 px-3 py-2 rounded font-mono text-sm text-white" style={{ background: '#8B5E3C' }}>
          <Plus size={15} /> New material type
        </button>
      </div>
      <p className="font-mono text-xs text-stone-500 mb-4">
        These are your raw material types and vendor costs — used by Quotes and Jobs to calculate pricing automatically.
      </p>

      <div className="bg-white border border-line rounded-lg divide-y divide-line">
        {materials.length === 0 && <p className="font-mono text-sm text-stone-500 p-10 text-center">No material types yet.</p>}
        {materials.map((m) => (
          <div key={m.id} className="flex items-center justify-between px-5 py-4">
            <div>
              <p className="font-medium" style={{ color: '#2B2420' }}>{m.name}</p>
              <p className="font-mono text-xs text-stone-500">
                {[m.category, m.thickness && `${m.thickness}"`, m.supplier].filter(Boolean).join(' · ')}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <span className="font-mono text-sm">{formatCurrency(m.cost_per_sheet || 0)}/sheet</span>
              <button onClick={() => openEdit(m)} className="font-mono text-xs underline text-stone-500">Edit</button>
              <button onClick={() => deleteMutation.mutate(m.id)}><Trash2 size={15} className="text-red-400" /></button>
            </div>
          </div>
        ))}
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" onClick={closeForm}>
          <div className="bg-white rounded-lg p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl">{editing ? 'Edit material type' : 'New material type'}</h2>
              <button onClick={closeForm}><X size={18} className="text-stone-400" /></button>
            </div>
            <div className="space-y-3">
              <input placeholder="Name (e.g. 1/8in Birch Plywood)" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              <select value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <div className="grid grid-cols-3 gap-2">
                <input type="number" placeholder="Thickness" value={formData.thickness} onChange={(e) => setFormData({ ...formData, thickness: e.target.value })} className="border border-line rounded px-2 py-2 font-mono text-sm" />
                <input type="number" placeholder="Width" value={formData.default_width} onChange={(e) => setFormData({ ...formData, default_width: e.target.value })} className="border border-line rounded px-2 py-2 font-mono text-sm" />
                <input type="number" placeholder="Height" value={formData.default_height} onChange={(e) => setFormData({ ...formData, default_height: e.target.value })} className="border border-line rounded px-2 py-2 font-mono text-sm" />
              </div>
              <input type="number" placeholder="Cost per sheet $" value={formData.cost_per_sheet} onChange={(e) => setFormData({ ...formData, cost_per_sheet: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              <input placeholder="Supplier" value={formData.supplier} onChange={(e) => setFormData({ ...formData, supplier: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              <div>
                <label className="font-mono text-[11px] text-stone-500 block mb-1 flex items-center gap-1">
                  <AlertTriangle size={11} /> Low stock threshold (sheets)
                </label>
                <input type="number" value={formData.low_stock_threshold} onChange={(e) => setFormData({ ...formData, low_stock_threshold: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              </div>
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
