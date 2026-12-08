import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { entities } from '@/lib/entities';
import { useAuth } from '@/lib/AuthContext';
import { formatCurrency } from '@/lib/profitCalculator';
import { Plus, X, Link2, AlertCircle, CheckCircle2 } from 'lucide-react';

const SOURCES = ['etsy', 'square', 'paypal', 'venmo_business', 'venmo_personal', 'zelle', 'cash', 'other'];

function emptyReceipt() {
  return { source: 'etsy', amount: '', received_date: new Date().toISOString().split('T')[0], external_ref: '', notes: '' };
}
function emptyDeposit() {
  return { amount: '', deposit_date: new Date().toISOString().split('T')[0], description: '' };
}

export default function Reconciliation() {
  const { shop } = useAuth();
  const queryClient = useQueryClient();
  const [receiptFormOpen, setReceiptFormOpen] = useState(false);
  const [depositFormOpen, setDepositFormOpen] = useState(false);
  const [receiptData, setReceiptData] = useState(emptyReceipt());
  const [depositData, setDepositData] = useState(emptyDeposit());
  const [selectedReceipt, setSelectedReceipt] = useState(null);
  const [selectedDeposit, setSelectedDeposit] = useState(null);

  const { data: receipts = [] } = useQuery({
    queryKey: ['payment_receipts', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.PaymentReceipt.filter({ shop_id: shop.id }, '-received_date'),
  });

  const { data: deposits = [] } = useQuery({
    queryKey: ['bank_deposits', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.BankDeposit.filter({ shop_id: shop.id }, '-deposit_date'),
  });

  const { data: links = [] } = useQuery({
    queryKey: ['reconciliation_links', shop?.id],
    enabled: !!shop,
    queryFn: () => entities.ReconciliationLink.filter({ shop_id: shop.id }),
  });

  const linkedReceiptIds = new Set(links.map((l) => l.payment_receipt_id));
  const linkedDepositIds = new Set(links.map((l) => l.bank_deposit_id));

  const unmatchedReceipts = receipts.filter((r) => !linkedReceiptIds.has(r.id));
  const unmatchedDeposits = deposits.filter((d) => !linkedDepositIds.has(d.id));

  const bySource = useMemo(() => {
    const map = {};
    for (const r of receipts) map[r.source] = (map[r.source] || 0) + (parseFloat(r.amount) || 0);
    return map;
  }, [receipts]);

  const createReceiptMutation = useMutation({
    mutationFn: () => entities.PaymentReceipt.create({ ...receiptData, shop_id: shop.id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payment_receipts'] });
      setReceiptFormOpen(false);
      setReceiptData(emptyReceipt());
    },
  });

  const createDepositMutation = useMutation({
    mutationFn: () => entities.BankDeposit.create({ ...depositData, shop_id: shop.id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bank_deposits'] });
      setDepositFormOpen(false);
      setDepositData(emptyDeposit());
    },
  });

  const linkMutation = useMutation({
    mutationFn: () =>
      entities.ReconciliationLink.create({
        shop_id: shop.id,
        payment_receipt_id: selectedReceipt.id,
        bank_deposit_id: selectedDeposit.id,
        matched_amount: Math.min(parseFloat(selectedReceipt.amount), parseFloat(selectedDeposit.amount)),
        match_type: 'manual',
        status:
          parseFloat(selectedReceipt.amount) === parseFloat(selectedDeposit.amount) ? 'confirmed' : 'flagged',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reconciliation_links'] });
      setSelectedReceipt(null);
      setSelectedDeposit(null);
    },
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h1 className="font-display text-3xl" style={{ color: '#2B2420' }}>Reconciliation</h1>
      </div>
      <p className="font-mono text-xs text-stone-500 mb-6">
        Every payment you receive — Etsy, Square, Zelle, Venmo, cash — lands here.
        Match it against what actually hit your bank to know what's really settled.
      </p>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {SOURCES.slice(0, 4).map((s) => (
          <div key={s} className="bg-white border border-line rounded-lg p-3">
            <p className="font-mono text-[10px] uppercase text-stone-500">{s.replace('_', ' ')}</p>
            <p className="font-display text-lg">{formatCurrency(bySource[s] || 0)}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Payment receipts column */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-mono text-sm uppercase tracking-wide text-stone-600">
              Payments received ({unmatchedReceipts.length} unmatched)
            </h2>
            <button onClick={() => setReceiptFormOpen(true)} className="font-mono text-xs text-clay flex items-center gap-1">
              <Plus size={13} /> Log payment
            </button>
          </div>
          <div className="bg-white border border-line rounded-lg divide-y divide-line max-h-[480px] overflow-y-auto">
            {unmatchedReceipts.length === 0 && (
              <p className="font-mono text-xs text-stone-400 p-6 text-center">All payments matched.</p>
            )}
            {unmatchedReceipts.map((r) => (
              <button
                key={r.id}
                onClick={() => setSelectedReceipt(r)}
                className={`w-full text-left flex items-center justify-between px-4 py-3 hover:bg-sand ${
                  selectedReceipt?.id === r.id ? 'bg-amber-50' : ''
                }`}
              >
                <div>
                  <p className="font-mono text-[10px] uppercase text-stone-400">{r.source} · {r.received_date}</p>
                  <p className="font-mono text-xs text-stone-500">{r.external_ref || '—'}</p>
                </div>
                <span className="font-semibold text-sm">{formatCurrency(r.amount)}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Bank deposits column */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-mono text-sm uppercase tracking-wide text-stone-600">
              Bank deposits ({unmatchedDeposits.length} unmatched)
            </h2>
            <button onClick={() => setDepositFormOpen(true)} className="font-mono text-xs text-clay flex items-center gap-1">
              <Plus size={13} /> Add deposit
            </button>
          </div>
          <div className="bg-white border border-line rounded-lg divide-y divide-line max-h-[480px] overflow-y-auto">
            {unmatchedDeposits.length === 0 && (
              <p className="font-mono text-xs text-stone-400 p-6 text-center">All deposits matched.</p>
            )}
            {unmatchedDeposits.map((d) => (
              <button
                key={d.id}
                onClick={() => setSelectedDeposit(d)}
                className={`w-full text-left flex items-center justify-between px-4 py-3 hover:bg-sand ${
                  selectedDeposit?.id === d.id ? 'bg-amber-50' : ''
                }`}
              >
                <div>
                  <p className="font-mono text-[10px] uppercase text-stone-400">{d.deposit_date}</p>
                  <p className="font-mono text-xs text-stone-500">{d.description || '—'}</p>
                </div>
                <span className="font-semibold text-sm">{formatCurrency(d.amount)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {selectedReceipt && selectedDeposit && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-white border border-line shadow-lg rounded-lg px-5 py-4 flex items-center gap-4 z-40">
          {parseFloat(selectedReceipt.amount) === parseFloat(selectedDeposit.amount) ? (
            <CheckCircle2 size={18} className="text-emerald-500" />
          ) : (
            <AlertCircle size={18} className="text-amber-500" />
          )}
          <p className="font-mono text-sm">
            Match {formatCurrency(selectedReceipt.amount)} ({selectedReceipt.source}) with{' '}
            {formatCurrency(selectedDeposit.amount)} deposit?
          </p>
          <button
            onClick={() => linkMutation.mutate()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded font-mono text-xs text-white"
            style={{ background: '#8B5E3C' }}
          >
            <Link2 size={13} /> Confirm match
          </button>
          <button onClick={() => { setSelectedReceipt(null); setSelectedDeposit(null); }}>
            <X size={16} className="text-stone-400" />
          </button>
        </div>
      )}

      {receiptFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" onClick={() => setReceiptFormOpen(false)}>
          <div className="bg-white rounded-lg p-6 w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl">Log a payment</h2>
              <button onClick={() => setReceiptFormOpen(false)}><X size={18} className="text-stone-400" /></button>
            </div>
            <div className="space-y-3">
              <select value={receiptData.source} onChange={(e) => setReceiptData({ ...receiptData, source: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm">
                {SOURCES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
              </select>
              <input type="number" placeholder="Amount" value={receiptData.amount} onChange={(e) => setReceiptData({ ...receiptData, amount: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              <input type="date" value={receiptData.received_date} onChange={(e) => setReceiptData({ ...receiptData, received_date: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              <input placeholder="Reference (memo, order ID, etc.)" value={receiptData.external_ref} onChange={(e) => setReceiptData({ ...receiptData, external_ref: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
            </div>
            <button onClick={() => createReceiptMutation.mutate()} disabled={!receiptData.amount} className="w-full mt-5 py-2.5 rounded font-mono text-sm text-white disabled:opacity-50" style={{ background: '#8B5E3C' }}>
              Save
            </button>
          </div>
        </div>
      )}

      {depositFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" onClick={() => setDepositFormOpen(false)}>
          <div className="bg-white rounded-lg p-6 w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl">Add bank deposit</h2>
              <button onClick={() => setDepositFormOpen(false)}><X size={18} className="text-stone-400" /></button>
            </div>
            <div className="space-y-3">
              <input type="number" placeholder="Amount" value={depositData.amount} onChange={(e) => setDepositData({ ...depositData, amount: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              <input type="date" value={depositData.deposit_date} onChange={(e) => setDepositData({ ...depositData, deposit_date: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
              <input placeholder="Bank description" value={depositData.description} onChange={(e) => setDepositData({ ...depositData, description: e.target.value })} className="w-full border border-line rounded px-3 py-2 font-mono text-sm" />
            </div>
            <button onClick={() => createDepositMutation.mutate()} disabled={!depositData.amount} className="w-full mt-5 py-2.5 rounded font-mono text-sm text-white disabled:opacity-50" style={{ background: '#8B5E3C' }}>
              Save
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
