import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  extractErrorMessage,
  fetchClients,
  fetchInvoices,
  generateBatchInvoices,
  generateInvoice,
  markInvoiceSent,
} from '../lib/api';
import { exportToCsv } from '../lib/exportCsv';
import type { BatchItemResult, InvoiceStatus } from '../lib/types';

export function InvoicesPage() {
  const { hasAnyRole } = useAuth();
  const canBill = hasAnyRole('ADMIN', 'FINANCE');
  const queryClient = useQueryClient();

  const today = new Date().toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 8)}01`;

  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | ''>('');
  const [clientId, setClientId] = useState('');
  const [periodStart, setPeriodStart] = useState(monthStart);
  const [periodEnd, setPeriodEnd] = useState(today);
  const [taxRatePercent, setTaxRatePercent] = useState('10');
  const [dueDays, setDueDays] = useState('30');
  const [batchResults, setBatchResults] = useState<BatchItemResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: clients = [] } = useQuery({ queryKey: ['clients'], queryFn: fetchClients });
  const { data: invoices = [] } = useQuery({
    queryKey: ['invoices', statusFilter],
    queryFn: () => fetchInvoices(statusFilter),
  });

  const generateMutation = useMutation({
    mutationFn: generateInvoice,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['billing-analytics'] });
      setBatchResults(null);
      setError(null);
      setFeedback(`Generated invoice ${created.summary.invoiceNumber} (${created.summary.currency} ${created.summary.totalAmount}).`);
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  const batchMutation = useMutation({
    mutationFn: generateBatchInvoices,
    onSuccess: (results) => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['billing-analytics'] });
      setBatchResults(results);
      setError(null);
      const createdCount = results.filter((r) => r.status === 'CREATED').length;
      setFeedback(`Batch run completed: ${createdCount} invoice(s) created across ${results.length} active client(s).`);
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  const sendMutation = useMutation({
    mutationFn: markInvoiceSent,
    onSuccess: (inv) => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      setError(null);
      setFeedback(`Invoice ${inv.invoiceNumber} marked as SENT.`);
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  function handleGenerateSingle(e: FormEvent) {
    e.preventDefault();
    const cid = clientId || clients[0]?.id;
    if (!cid) return;
    generateMutation.mutate({
      clientId: cid,
      periodStart,
      periodEnd,
      taxRatePercent: Number(taxRatePercent || 0),
      dueDays: Number(dueDays || 30),
    });
  }

  function handleBatchGenerate() {
    batchMutation.mutate({
      periodStart,
      periodEnd,
      taxRatePercent: Number(taxRatePercent || 0),
      dueDays: Number(dueDays || 30),
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Billing &amp; Invoices</h1>
          <p className="text-sm text-slate-500">
            Convert approved billable timesheets into client invoices (single or concurrent multi-client batch)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={invoices.length === 0}
            onClick={() =>
              exportToCsv(
                `openorg-invoices-${today}.csv`,
                ['Invoice #', 'Client', 'Period Start', 'Period End', 'Issue Date', 'Due Date', 'Currency', 'Total', 'Paid', 'Balance Due', 'Status'],
                invoices.map((inv) => [
                  inv.invoiceNumber,
                  inv.clientName,
                  inv.periodStart,
                  inv.periodEnd,
                  inv.issueDate,
                  inv.dueDate,
                  inv.currency,
                  inv.totalAmount,
                  inv.amountPaid,
                  inv.balanceDue,
                  inv.status,
                ]),
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as InvoiceStatus | '')}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="DRAFT">DRAFT</option>
            <option value="SENT">SENT</option>
            <option value="PARTIALLY_PAID">PARTIALLY_PAID</option>
            <option value="PAID">PAID</option>
            <option value="OVERDUE">OVERDUE</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}
      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {feedback}
        </div>
      )}

      {canBill && (
        <form
          onSubmit={handleGenerateSingle}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">Invoice Generator</h2>
            <button
              type="button"
              disabled={batchMutation.isPending}
              onClick={handleBatchGenerate}
              className="rounded-lg border border-indigo-600 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
            >
              {batchMutation.isPending ? 'Running Concurrent Batch…' : '⚡ Batch Generate All Active Clients'}
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-6">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">Client</label>
              <select
                value={clientId || clients[0]?.id || ''}
                onChange={(e) => setClientId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.billingCurrency})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Period Start</label>
              <input
                type="date"
                required
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Period End</label>
              <input
                type="date"
                required
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Tax % / Due Days</label>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="number"
                  min="0"
                  max="50"
                  step="0.5"
                  value={taxRatePercent}
                  onChange={(e) => setTaxRatePercent(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"
                  title="Tax %"
                />
                <input
                  type="number"
                  min="1"
                  max="180"
                  value={dueDays}
                  onChange={(e) => setDueDays(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"
                  title="Due days"
                />
              </div>
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={generateMutation.isPending}
                className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {generateMutation.isPending ? 'Generating…' : 'Generate'}
              </button>
            </div>
          </div>

          {batchResults && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
              <div className="font-semibold text-slate-700">Batch Results (Concurrent REQUIRES_NEW):</div>
              {batchResults.map((r) => (
                <div key={r.clientId} className="flex items-center justify-between">
                  <span className="font-medium text-slate-800">{r.clientName}</span>
                  <span
                    className={
                      r.status === 'CREATED'
                        ? 'text-emerald-700 font-semibold'
                        : r.status === 'SKIPPED'
                          ? 'text-slate-500'
                          : 'text-red-700'
                    }
                  >
                    {r.status} — {r.message}
                  </span>
                </div>
              ))}
            </div>
          )}
        </form>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Invoice #</th>
              <th className="px-4 py-3">Client</th>
              <th className="px-4 py-3">Period / Due</th>
              <th className="px-4 py-3">Total / Due</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {invoices.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                  No invoices generated yet. Use the Invoice Generator above to bill approved timesheets.
                </td>
              </tr>
            ) : (
              invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-indigo-700">
                    <Link to={`/invoices/${inv.id}`} className="hover:underline">
                      {inv.invoiceNumber}
                    </Link>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">{inv.clientName}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <div>
                      {inv.periodStart} → {inv.periodEnd}
                    </div>
                    <div className="text-slate-400">Due: {inv.dueDate}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">
                      {inv.currency} {inv.totalAmount}
                    </div>
                    <div className="text-xs text-slate-500">
                      Balance: {inv.currency} {inv.balanceDue}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        inv.status === 'PAID'
                          ? 'bg-emerald-50 text-emerald-700'
                          : inv.status === 'OVERDUE'
                            ? 'bg-red-50 text-red-700'
                            : inv.status === 'SENT' || inv.status === 'PARTIALLY_PAID'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {inv.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Link
                        to={`/invoices/${inv.id}`}
                        className="text-xs font-medium text-indigo-600 hover:underline"
                      >
                        View / Pay
                      </Link>
                      {canBill && inv.status === 'DRAFT' && (
                        <button
                          type="button"
                          onClick={() => sendMutation.mutate(inv.id)}
                          className="text-xs font-medium text-emerald-700 hover:underline"
                        >
                          Mark Sent
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
