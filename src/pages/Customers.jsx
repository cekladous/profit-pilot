import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { entities } from '@/lib/entities';
import { useAuth } from '@/lib/AuthContext';
import { Plus, Pencil, Trash2, X } from 'lucide-react';

const EMPTY = { name: '', email: '', phone: '', company: '', address: '', notes: '' };

export default function Customers() {
  const { shop } = useAuth();
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [formData, setFormData] = useState(EMPTY);

  const { data: customers = [], isLoading } = useQuery({
    queryKey: ['customers', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.Customer.filter({ shop_id: shop.id }, '-created_at'),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing) return entities.Customer.update(editing.id, formData);
      return entities.Customer.create({ ...formData, shop_id: shop.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      closeForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => entities.Customer.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['customers'] }),
  });

  const openNew = () => { setEditing(null); setFormData(EMPTY); setFormOpen(true); };
  const openEdit = (c) => { setEditing(c); setFormData(c); setFormOpen(true); };
  const closeForm = () => { setFormOpen(false); setEditing(null); setFormData(EMPTY); };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-3xl" style={{ color: '#2B2420' }}>Customers</h1>
        <button
          onClick={openNew}
          className="flex items-center gap-1.5 px-3 py-2 rounded font-mono text-sm text-white"
          style={{ background: '#8B5E3C' }}
        >
          <Plus size={15} /> New customer
        </button>
      </div>

      {isLoading && <p className="font-mono text-sm text-stone-500">Loading…</p>}

      {!isLoading && customers.length === 0 && (
        <div className="bg-white border border-line rounded-lg p-10 text-center">
          <p className="font-mono text-sm text-stone-500">No customers yet. Add your first one.</p>
        </div>
      )}

      <div className="bg-white border border-line rounded-lg divide-y divide-line">
        {customers.map((c) => (
          <div key={c.id} className="flex items-center justify-between px-5 py-4">
            <div>
              <p className="font-medium" style={{ color: '#2B2420' }}>{c.name}</p>
              <p className="font-mono text-xs text-stone-500">
                {[c.email, c.phone, c.company].filter(Boolean).join(' · ')}
              </p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => openEdit(c)} className="p-2 hover:bg-sand rounded">
                <Pencil size={15} className="text-stone-500" />
              </button>
              <button
                onClick={() => confirm(`Delete ${c.name}?`) && deleteMutation.mutate(c.id)}
                className="p-2 hover:bg-sand rounded"
              >
                <Trash2 size={15} className="text-red-500" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" onClick={closeForm}>
          <div className="bg-white rounded-lg p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl">{editing ? 'Edit customer' : 'New customer'}</h2>
              <button onClick={closeForm}><X size={18} className="text-stone-400" /></button>
            </div>
            <div className="space-y-3">
              {['name', 'email', 'phone', 'company', 'address'].map((field) => (
                <input
                  key={field}
                  placeholder={field.charAt(0).toUpperCase() + field.slice(1)}
                  value={formData[field] || ''}
                  onChange={(e) => setFormData({ ...formData, [field]: e.target.value })}
                  className="w-full border border-line rounded px-3 py-2 font-mono text-sm"
                />
              ))}
              <textarea
                placeholder="Notes"
                value={formData.notes || ''}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                className="w-full border border-line rounded px-3 py-2 font-mono text-sm"
                rows={3}
              />
            </div>
            <button
              onClick={() => saveMutation.mutate()}
              disabled={!formData.name || saveMutation.isPending}
              className="w-full mt-5 py-2.5 rounded font-mono text-sm text-white disabled:opacity-50"
              style={{ background: '#8B5E3C' }}
            >
              {saveMutation.isPending ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
