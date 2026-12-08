import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { entities } from '@/lib/entities';
import { useAuth } from '@/lib/AuthContext';
import { formatCurrency } from '@/lib/profitCalculator';
import { Plus, X, Trash2 } from 'lucide-react';

const STATUS_OPTIONS = ['pending', 'in_progress', 'completed', 'cancelled'];
const OP_TYPES = ['cut', 'engrave', 'score', 'print', 'assembly', 'other'];

function emptyJob() {
  return {
    job_number: `JOB-${Date.now().toString().slice(-6)}`,
    product_id: '', quantity: 1, operations: [], status: 'pending', notes: '',
  };
}

export default function Jobs() {
  const { shop } = useAuth();
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formData, setFormData] = useState(emptyJob());

  const { data: jobs = [] } = useQuery({
    queryKey: ['jobs', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.Job.filter({ shop_id: shop.id }, '-created_at'),
  });

  const { data: products = [] } = useQuery({
    queryKey: ['products', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.Product.filter({ shop_id: shop.id }),
  });

  const { data: machines = [] } = useQuery({
    queryKey: ['machines', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.Machine.filter({ shop_id: shop.id }),
  });

  const { data: settingsRows } = useQuery({
    queryKey: ['settings', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.Settings.filter({ shop_id: shop.id }),
  });
  const settings = settingsRows?.[0];

  // ---- Cost calculation from operations ----
  const costs = useMemo(() => {
    let machineTimeCost = 0;
    let electricityCost = 0;
    for (const op of formData.operations || []) {
      const machine = machines.find((m) => m.id === op.machine_id);
      const hours = (parseFloat(op.duration_minutes) || 0) / 60;
      if (machine) {
        machineTimeCost += hours * (parseFloat(machine.hourly_rate) || 0);
        const watts = parseFloat(machine.wattage) || 0;
        const kwh = (watts / 1000) * hours;
        electricityCost += kwh * (parseFloat(settings?.electricity_rate) || 0.12);
      }
    }
    const overheadCost = (parseFloat(settings?.monthly_overhead) || 0) / 30; // rough daily allocation
    const totalCost = machineTimeCost + electricityCost + overheadCost;
    return { machineTimeCost, electricityCost, overheadCost, totalCost };
  }, [formData.operations, machines, settings]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        ...formData,
        machine_time_cost: costs.machineTimeCost,
        electricity_cost: costs.electricityCost,
        overhead_cost: costs.overheadCost,
        total_cost: costs.totalCost,
        product_id: formData.product_id || null,
      };
      if (editing) return entities.Job.update(editing.id, payload);
      return entities.Job.create({ ...payload, shop_id: shop.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      closeForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => entities.Job.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['jobs'] }),
  });

  const openNew = () => { setEditing(null); setFormData(emptyJob()); setFormOpen(true); };
  const openEdit = (j) => { setEditing(j); setFormData({ ...emptyJob(), ...j }); setFormOpen(true); };
  const closeForm = () => { setFormOpen(false); setEditing(null); setFormData(emptyJob()); };

  const addOperation = () =>
    setFormData((f) => ({ ...f, operations: [...(f.operations || []), { type: 'cut', machine_id: '', duration_minutes: 0 }] }));
  const updateOperation = (i, field, value) =>
    setFormData((f) => {
      const ops = [...f.operations];
      ops[i] = { ...ops[i], [field]: value };
      return { ...f, operations: ops };
    });
  const removeOperation = (i) =>
    setFormData((f) => ({ ...f, operations: f.operations.filter((_, idx) => idx !== i) }));

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-3xl" style={{ color: '#2B2420' }}>Jobs</h1>
        <button onClick={openNew} className="flex items-center gap-1.5 px-3 py-2 rounded font-mono text-sm text-white" style={{ background: '#8B5E3C' }}>
          <Plus size={15} /> New job
        </button>
      </div>
      <p className="font-mono text-xs text-stone-500 mb-4">
        Track production runs — machine time, materials, and cost per batch.
      </p>

      <div className="bg-white border border-line rounded-lg divide-y divide-line">
        {jobs.length === 0 && <p className="font-mono text-sm text-stone-500 p-10 text-center">No jobs yet.</p>}
        {jobs.map((j) => {
          const product = products.find((p) => p.id === j.product_id);
          return (
            <div key={j.id} className="flex items-center justify-between px-5 py-4">
              <div>
                <p className="font-mono text-xs text-stone-400">{j.job_number}</p>
                <p className="font-medium" style={{ color: '#2B2420' }}>{product?.name || 'No product linked'} × {j.quantity}</p>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-mono text-xs px-2 py-1 rounded-full bg-sand text-stone-600">{j.status}</span>
                <span className="font-semibold">{formatCurrency(j.total_cost || 0)}</span>
                <button onClick={() => openEdit(j)} className="font-mono text-xs underline text-stone-500">Edit</button>
                <button onClick={() => deleteMutation.mutate(j.id)}><Trash2 size={15} className="text-red-400" /></button>
              </div>
            </div>
          );
        })}
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 py-8 overflow-y-auto" onClick={closeForm}>
          <div className="bg-white rounded-lg p-6 w-full max-w-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-2xl">{editing ? 'Edit job' : 'New job'}</h2>
              <button onClick={closeForm}><X size={20} className="text-stone-400" /></button>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4">
              <select value={formData.product_id} onChange={(e) => setFormData({ ...formData, product_id: e.target.value })} className="border border-line rounded px-3 py-2 font-mono text-sm">
                <option value="">No product linked</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <input type="number" placeholder="Quantity" value={formData.quantity} onChange={(e) => setFormData({ ...formData, quantity: e.target.value })} className="border border-line rounded px-3 py-2 font-mono text-sm" />
              <select value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })} className="border border-line rounded px-3 py-2 font-mono text-sm col-span-2">
                {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
              </select>
            </div>

            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <p className="font-mono text-xs uppercase tracking-wide text-stone-500">Operations (machine steps)</p>
                <button onClick={addOperation} className="font-mono text-xs text-clay flex items-center gap-1"><Plus size={13} /> Add step</button>
              </div>
              {(formData.operations || []).map((op, i) => (
                <div key={i} className="grid grid-cols-[100px_1fr_90px_24px] gap-2 mb-2">
                  <select value={op.type} onChange={(e) => updateOperation(i, 'type', e.target.value)} className="border border-line rounded px-2 py-1.5 font-mono text-xs">
                    {OP_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <select value={op.machine_id} onChange={(e) => updateOperation(i, 'machine_id', e.target.value)} className="border border-line rounded px-2 py-1.5 font-mono text-xs">
                    <option value="">Select machine</option>
                    {machines.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                  <input type="number" placeholder="minutes" value={op.duration_minutes} onChange={(e) => updateOperation(i, 'duration_minutes', e.target.value)} className="border border-line rounded px-2 py-1.5 font-mono text-xs" />
                  <button onClick={() => removeOperation(i)}><Trash2 size={14} className="text-red-400" /></button>
                </div>
              ))}
            </div>

            <div className="rounded-lg p-4 mb-5" style={{ background: '#2B2420' }}>
              <p className="font-mono text-xs uppercase tracking-widest text-amber-200 mb-2">Estimated cost</p>
              <div className="grid grid-cols-2 gap-1 font-mono text-xs text-stone-300">
                <span>Machine time</span><span className="text-right">{formatCurrency(costs.machineTimeCost)}</span>
                <span>Electricity</span><span className="text-right">{formatCurrency(costs.electricityCost)}</span>
                <span>Overhead (daily)</span><span className="text-right">{formatCurrency(costs.overheadCost)}</span>
                <span className="text-white font-semibold pt-1 border-t border-stone-600 mt-1">Total</span>
                <span className="text-right text-white font-semibold pt-1 border-t border-stone-600 mt-1">{formatCurrency(costs.totalCost)}</span>
              </div>
            </div>

            <textarea placeholder="Notes" value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm mb-4" rows={2} />

            <button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending} className="w-full py-2.5 rounded font-mono text-sm text-white disabled:opacity-50" style={{ background: '#8B5E3C' }}>
              {saveMutation.isPending ? 'Saving…' : 'Save job'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
