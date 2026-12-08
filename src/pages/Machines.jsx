import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { entities } from '@/lib/entities';
import { useAuth } from '@/lib/AuthContext';
import { Plus, X, Trash2 } from 'lucide-react';

const BRANDS = [
  ['atomstack', 'Atomstack'], ['boss', 'Boss Laser'], ['creality', 'Creality'],
  ['epilog', 'Epilog'], ['fsl', 'Full Spectrum Laser'], ['generic', 'Generic/K40'],
  ['glowforge', 'Glowforge'], ['laserpecker', 'LaserPecker'], ['longer', 'Longer'],
  ['omtech', 'OMTech'], ['trotec', 'Trotec'], ['xtool', 'xTool'], ['other', 'Other'],
];

const TYPES = ['laser', 'cnc', '3d_printer', 'vinyl_cutter', 'other'];

function emptyMachine() {
  return { name: '', brand: '', model: '', type: 'laser', wattage: '', hourly_rate: '', purchase_price: '', purchase_date: '', depreciation_years: 5 };
}

export default function Machines() {
  const { shop } = useAuth();
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formData, setFormData] = useState(emptyMachine());

  const { data: machines = [] } = useQuery({
    queryKey: ['machines', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.Machine.filter({ shop_id: shop.id }, '-created_at'),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing) return entities.Machine.update(editing.id, formData);
      return entities.Machine.create({ ...formData, shop_id: shop.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['machines'] });
      closeForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => entities.Machine.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['machines'] }),
  });

  const openNew = () => { setEditing(null); setFormData(emptyMachine()); setFormOpen(true); };
  const openEdit = (m) => { setEditing(m); setFormData({ ...emptyMachine(), ...m }); setFormOpen(true); };
  const closeForm = () => { setFormOpen(false); setEditing(null); setFormData(emptyMachine()); };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-3xl" style={{ color: '#2B2420' }}>Machines</h1>
        <button onClick={openNew} className="flex items-center gap-1.5 px-3 py-2 rounded font-mono text-sm text-white" style={{ background: '#8B5E3C' }}>
          <Plus size={15} /> New machine
        </button>
      </div>

      <div className="bg-white border border-line rounded-lg divide-y divide-line">
        {machines.length === 0 && <p className="font-mono text-sm text-stone-500 p-10 text-center">No machines added yet.</p>}
        {machines.map((m) => (
          <div key={m.id} className="flex items-center justify-between px-5 py-4">
            <div>
              <p className="font-medium" style={{ color: '#2B2420' }}>{m.name}</p>
              <p className="font-mono text-xs text-stone-500">
                {[BRANDS.find((b) => b[0] === m.brand)?.[1], m.model, m.wattage && `${m.wattage}W`].filter(Boolean).join(' · ')}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <span className="font-mono text-sm">${m.hourly_rate}/hr</span>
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
              <h2 className="font-display text-xl">{editing ? 'Edit machine' : 'New machine'}</h2>
              <button onClick={closeForm}><X size={18} className="text-stone-400" /></button>
            </div>
            <div className="space-y-3">
              <input placeholder="Name (e.g. Main laser)" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              <select value={formData.brand} onChange={(e) => setFormData({ ...formData, brand: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm">
                <option value="">Select brand</option>
                {BRANDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <input placeholder="Model" value={formData.model} onChange={(e) => setFormData({ ...formData, model: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              <select value={formData.type} onChange={(e) => setFormData({ ...formData, type: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm">
                {TYPES.map((t) => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input type="number" placeholder="Wattage" value={formData.wattage} onChange={(e) => setFormData({ ...formData, wattage: e.target.value })} className="border border-line rounded px-3 py-2 font-mono text-sm" />
                <input type="number" placeholder="Hourly rate $" value={formData.hourly_rate} onChange={(e) => setFormData({ ...formData, hourly_rate: e.target.value })} className="border border-line rounded px-3 py-2 font-mono text-sm" />
                <input type="number" placeholder="Purchase price $" value={formData.purchase_price} onChange={(e) => setFormData({ ...formData, purchase_price: e.target.value })} className="border border-line rounded px-3 py-2 font-mono text-sm" />
                <input type="date" value={formData.purchase_date} onChange={(e) => setFormData({ ...formData, purchase_date: e.target.value })} className="border border-line rounded px-3 py-2 font-mono text-sm" />
              </div>
              <div>
                <label className="font-mono text-[11px] text-stone-500 block mb-1">Depreciation period (years)</label>
                <input type="number" value={formData.depreciation_years} onChange={(e) => setFormData({ ...formData, depreciation_years: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              </div>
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
