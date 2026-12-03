import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  extractErrorMessage,
  fetchInvoiceDetail,
  markInvoiceSent,
  recordInvoicePayment,
} from '../lib/api';

export function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { hasAnyRole } = useAuth();
  const canBill = hasAnyRole('ADMIN', 'FINANCE');
  const queryClient = useQueryClient();

  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('BANK_TRANSFER');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data: detail, isLoading } = useQuery({
    queryKey: ['invoice-detail', id],
    queryFn: () => fetchInvoiceDetail(id!),
    enabled: Boolean(id),
  });

  const paymentMutation = useMutation({
    mutationFn: (payload: {
      paymentDate: string;
      amount: number;
      paymentMethod: string;
      referenceNumber?: string;
    }) => recordInvoicePayment(id!, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoice-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['billing-analytics'] });
      setAmount('');
      setReferenceNumber('');
      setError(null);
      setFeedback('Payment recorded.');
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  const sendMutation = useMutation({
    mutationFn: () => markInvoiceSent(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['invoice-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      setFeedback('Invoice marked as SENT.');
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  if (isLoading || !detail) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Loading invoice…
      </div>
    );
  }

  const s = detail.summary;

  function handleRecordPayment(e: FormEvent) {
    e.preventDefault();
    paymentMutation.mutate({
      paymentDate,
      amount: Number(amount),
      paymentMethod,
      referenceNumber: referenceNumber || undefined,
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link to="/invoices" className="text-xs font-medium text-indigo-600 hover:underline">
          ← Back to Invoices
        </Link>
        <div className="flex gap-2">
          {canBill && s.status === 'DRAFT' && (
            <button
              type="button"
              onClick={() => sendMutation.mutate()}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
            >
              Mark Sent
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Print / Save PDF
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 print:hidden">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 print:hidden">
          {feedback}
        </div>
      )}

      {/* Printable Invoice Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-xs">
        <div className="flex flex-wrap justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">OpenOrg HRMS</h1>
            <p className="text-xs text-slate-500">Client Billing Invoice</p>
          </div>
          <div className="text-right">
            <div className="font-mono text-xl font-bold text-indigo-700">{s.invoiceNumber}</div>
            <div className="mt-1 text-xs font-semibold text-slate-700">Status: {s.status}</div>
            <div className="text-xs text-slate-500">
              Issued: {s.issueDate} · Due: {s.dueDate}
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 text-sm">
          <div>
            <div className="text-xs font-semibold uppercase text-slate-400">Bill To</div>
            <div className="mt-1 font-semibold text-slate-900">
              {s.clientName} ({s.clientCode})
            </div>
            {detail.clientContactName && <div className="text-slate-600">{detail.clientContactName}</div>}
            {detail.clientContactEmail && <div className="text-slate-500">{detail.clientContactEmail}</div>}
            {detail.clientBillingAddress && (
              <div className="mt-1 text-xs text-slate-500">{detail.clientBillingAddress}</div>
            )}
          </div>
          <div className="sm:text-right">
            <div className="text-xs font-semibold uppercase text-slate-400">Billing Period</div>
            <div className="mt-1 font-medium text-slate-800">
              {s.periodStart} to {s.periodEnd}
            </div>
          </div>
        </div>

        <table className="mt-6 w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-3 py-2.5">Description</th>
              <th className="px-3 py-2.5 text-right">Hours</th>
              <th className="px-3 py-2.5 text-right">Rate</th>
              <th className="px-3 py-2.5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {detail.lineItems.map((li) => (
              <tr key={li.id}>
                <td className="px-3 py-3 text-slate-800">{li.description}</td>
                <td className="px-3 py-3 text-right text-slate-700">{li.hours}</td>
                <td className="px-3 py-3 text-right text-slate-700">
                  {s.currency} {li.hourlyRate}
                </td>
                <td className="px-3 py-3 text-right font-semibold text-slate-900">
                  {s.currency} {li.lineTotal}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="ml-auto mt-6 w-full max-w-xs space-y-1.5 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span>
              {s.currency} {s.subtotal}
            </span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Tax ({s.taxRatePercent}%)</span>
            <span>
              {s.currency} {s.taxAmount}
            </span>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
            <span>Total</span>
            <span>
              {s.currency} {s.totalAmount}
            </span>
          </div>
          <div className="flex justify-between text-emerald-700">
            <span>Paid</span>
            <span>
              {s.currency} {s.amountPaid}
            </span>
          </div>
          <div className="flex justify-between font-semibold text-indigo-700">
            <span>Balance Due</span>
            <span>
              {s.currency} {s.balanceDue}
            </span>
          </div>
        </div>
      </div>

      {/* Payment Logger & History (hidden when printing) */}
      <div className="grid gap-6 md:grid-cols-2 print:hidden">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 text-base font-semibold text-slate-900">
            Payment History ({detail.payments.length})
          </h2>
          {detail.payments.length === 0 ? (
            <p className="text-sm text-slate-500">No payments recorded yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {detail.payments.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="font-medium text-slate-900">
                      {s.currency} {p.amount} · {p.paymentMethod}
                    </div>
                    <div className="text-xs text-slate-500">
                      {p.paymentDate} {p.referenceNumber ? `· Ref: ${p.referenceNumber}` : ''}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {canBill && s.status !== 'PAID' && s.status !== 'VOID' && (
          <form
            onSubmit={handleRecordPayment}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-5"
          >
            <h2 className="text-base font-semibold text-slate-900">Record Payment</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Date *</label>
                <input
                  required
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Amount ({s.currency}) *
                </label>
                <input
                  required
                  type="number"
                  min="0.01"
                  max={s.balanceDue}
                  step="0.01"
                  placeholder={String(s.balanceDue)}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="BANK_TRANSFER">BANK_TRANSFER</option>
                  <option value="ACH">ACH</option>
                  <option value="WIRE">WIRE</option>
                  <option value="CARD">CARD</option>
                  <option value="CHECK">CHECK</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Reference #</label>
                <input
                  placeholder="TXN-9921"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={paymentMutation.isPending}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {paymentMutation.isPending ? 'Recording…' : 'Record Payment'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
