import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { entities } from '@/lib/entities';
import { useAuth } from '@/lib/AuthContext';

const FIELD_GROUPS = [
  {
    title: 'Business basics',
    fields: [
      ['business_name', 'Business name', 'text'],
      ['user_name', 'Your name', 'text'],
      ['default_markup', 'Default markup %', 'number'],
      ['monthly_overhead', 'Monthly overhead $', 'number'],
      ['electricity_rate', 'Electricity rate ($/kWh)', 'number'],
    ],
  },
  {
    title: 'Etsy fees',
    fields: [
      ['etsy_listing_fee', 'Listing fee $', 'number'],
      ['etsy_transaction_fee_percent', 'Transaction fee %', 'number'],
      ['share_save_rate_pct', 'Share & Save credit rate %', 'number'],
      ['offsite_ads_rate', 'Offsite ads rate %', 'number'],
    ],
  },
  {
    title: 'Payment processor fees',
    fields: [
      ['square_fee_percent', 'Square fee %', 'number'],
      ['square_fee_fixed', 'Square fee fixed $', 'number'],
      ['paypal_fee_percent', 'PayPal fee %', 'number'],
      ['paypal_fee_fixed', 'PayPal fee fixed $', 'number'],
      ['venmo_business_fee_percent', 'Venmo Business fee %', 'number'],
      ['venmo_business_fee_fixed', 'Venmo Business fee fixed $', 'number'],
    ],
  },
];

export default function Settings() {
  const { shop } = useAuth();
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState(null);
  const [saved, setSaved] = useState(false);

  const { data: rows } = useQuery({
    queryKey: ['settings', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.Settings.filter({ shop_id: shop.id }),
  });

  useEffect(() => {
    if (rows?.[0] && !formData) setFormData(rows[0]);
  }, [rows]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const { error } = await import('@/lib/supabase').then(({ supabase }) =>
        supabase.from('settings').update(formData).eq('shop_id', shop.id)
      );
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
    },
  });

  if (!formData) return <p className="font-mono text-sm text-stone-500">Loading…</p>;

  return (
    <div className="max-w-2xl">
      <h1 className="font-display text-3xl mb-6" style={{ color: '#2B2420' }}>Settings</h1>

      {FIELD_GROUPS.map((group) => (
        <div key={group.title} className="bg-white border border-line rounded-lg p-5 mb-5">
          <h2 className="font-mono text-xs uppercase tracking-wide text-stone-500 mb-4">{group.title}</h2>
          <div className="grid grid-cols-2 gap-4">
            {group.fields.map(([key, label, type]) => (
              <div key={key}>
                <label className="font-mono text-[11px] text-stone-500 block mb-1">{label}</label>
                <input
                  type={type}
                  value={formData[key] ?? ''}
                  onChange={(e) => setFormData({ ...formData, [key]: e.target.value })}
                  className="w-full border border-line rounded px-3 py-2 font-mono text-sm"
                />
              </div>
            ))}
          </div>
        </div>
      ))}

      <button
        onClick={() => saveMutation.mutate()}
        className="px-5 py-2.5 rounded font-mono text-sm text-white"
        style={{ background: '#8B5E3C' }}
      >
        {saved ? 'Saved ✓' : saveMutation.isPending ? 'Saving…' : 'Save settings'}
      </button>
    </div>
  );
}
