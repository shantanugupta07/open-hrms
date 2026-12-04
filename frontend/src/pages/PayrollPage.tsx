import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Printer } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  extractErrorMessage,
  fetchAllPayslips,
  fetchEmployees,
  fetchMyPayslips,
  fetchPayslipHtml,
  fetchSalaryStructures,
  markPayslipPaid,
  runMonthlyPayrollBatch,
  upsertSalaryStructure,
} from '../lib/api';
import { exportToCsv } from '../lib/exportCsv';
import type { PayslipBatchItemResult } from '../lib/types';

export function PayrollPage() {
  const { hasAnyRole } = useAuth();
  const isPayrollAdmin = hasAnyRole('ADMIN', 'FINANCE', 'HR');
  const canRunPayroll = hasAnyRole('ADMIN', 'FINANCE');
  const queryClient = useQueryClient();

  const now = new Date();
  const [tab, setTab] = useState<'payslips' | 'structures' | 'my'>(isPayrollAdmin ? 'payslips' : 'my');
  const [payYear, setPayYear] = useState(now.getUTCFullYear());
  const [payMonth, setPayMonth] = useState(now.getUTCMonth() + 1);
  const [batchResults, setBatchResults] = useState<PayslipBatchItemResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Salary structure form
  const [empId, setEmpId] = useState('');
  const [baseSalary, setBaseSalary] = useState('8500');
  const [housingAllowance, setHousingAllowance] = useState('1000');
  const [transportAllowance, setTransportAllowance] = useState('300');
  const [taxPercent, setTaxPercent] = useState('18');
  const [otherDeductions, setOtherDeductions] = useState('150');
  const [effectiveFrom, setEffectiveFrom] = useState(() => new Date().toISOString().slice(0, 10));

  const { data: allPayslips = [] } = useQuery({
    queryKey: ['all-payslips'],
    queryFn: fetchAllPayslips,
    enabled: isPayrollAdmin,
  });
  const { data: myPayslips = [] } = useQuery({
    queryKey: ['my-payslips'],
    queryFn: fetchMyPayslips,
  });
  const { data: structures = [] } = useQuery({
    queryKey: ['salary-structures'],
    queryFn: fetchSalaryStructures,
    enabled: isPayrollAdmin,
  });
  const { data: employees = [] } = useQuery({
    queryKey: ['employees-all'],
    queryFn: () => fetchEmployees(),
    enabled: isPayrollAdmin,
  });

  const batchMutation = useMutation({
    mutationFn: () => runMonthlyPayrollBatch(payYear, payMonth),
    onSuccess: (results) => {
      queryClient.invalidateQueries({ queryKey: ['all-payslips'] });
      queryClient.invalidateQueries({ queryKey: ['my-payslips'] });
      setBatchResults(results);
      setError(null);
      const created = results.filter((r) => r.status === 'CREATED').length;
      setFeedback(`Monthly payroll batch finished: ${created} created across ${results.length} employee(s).`);
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  const paidMutation = useMutation({
    mutationFn: markPayslipPaid,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-payslips'] });
      queryClient.invalidateQueries({ queryKey: ['my-payslips'] });
      setError(null);
      setFeedback('Payslip marked as PAID.');
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  const structureMutation = useMutation({
    mutationFn: (payload: {
      employeeId: string;
      baseSalary: number;
      housingAllowance: number;
      transportAllowance: number;
      taxDeductionPercent: number;
      otherDeductions: number;
      effectiveFrom: string;
    }) =>
      upsertSalaryStructure(payload.employeeId, {
        currency: 'USD',
        baseSalary: payload.baseSalary,
        housingAllowance: payload.housingAllowance,
        transportAllowance: payload.transportAllowance,
        taxDeductionPercent: payload.taxDeductionPercent,
        otherDeductions: payload.otherDeductions,
        effectiveFrom: payload.effectiveFrom,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['salary-structures'] });
      setError(null);
      setFeedback('Salary structure saved.');
    },
    onError: (err) => setError(extractErrorMessage(err)),
  });

  function handleSaveStructure(e: FormEvent) {
    e.preventDefault();
    const target = empId || employees[0]?.id;
    if (!target) return;
    structureMutation.mutate({
      employeeId: target,
      baseSalary: Number(baseSalary),
      housingAllowance: Number(housingAllowance || 0),
      transportAllowance: Number(transportAllowance || 0),
      taxDeductionPercent: Number(taxPercent || 0),
      otherDeductions: Number(otherDeductions || 0),
      effectiveFrom,
    });
  }

  const displayedPayslips = tab === 'my' ? myPayslips : allPayslips;

  async function handlePrintPayslip(id: string) {
    try {
      const html = await fetchPayslipHtml(id);
      const win = window.open('', '_blank', 'width=800,height=700');
      if (win) {
        win.document.write(html);
        win.document.close();
        win.focus();
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            {isPayrollAdmin ? 'Payroll & Payslips (v2)' : 'My Payslips'}
          </h1>
          <p className="text-sm text-slate-500">
            Salary templates and concurrent monthly batch payslip generation
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={(tab === 'my' ? myPayslips : allPayslips).length === 0}
            onClick={() => {
              const list = tab === 'my' || !isPayrollAdmin ? myPayslips : allPayslips;
              exportToCsv(
                `openorg-payslips-${payYear}-${String(payMonth).padStart(2, '0')}.csv`,
                ['Employee Code', 'Employee Name', 'Year', 'Month', 'Currency', 'Gross Pay', 'Tax', 'Other Deductions', 'Net Pay', 'Status'],
                list.map((p) => [
                  p.employeeCode,
                  p.employeeName,
                  p.payYear,
                  p.payMonth,
                  p.currency,
                  p.grossPay,
                  p.taxDeduction,
                  p.otherDeductions,
                  p.netPay,
                  p.status,
                ]),
              );
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          {isPayrollAdmin && (
            <div className="flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setTab('payslips')}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                tab === 'payslips' ? 'bg-indigo-600 text-white' : 'text-slate-600'
              }`}
            >
              All Payslips ({allPayslips.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('structures')}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                tab === 'structures' ? 'bg-indigo-600 text-white' : 'text-slate-600'
              }`}
            >
              Salary Structures ({structures.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('my')}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${
                tab === 'my' ? 'bg-indigo-600 text-white' : 'text-slate-600'
              }`}
            >
              My Payslips ({myPayslips.length})
            </button>
          </div>
          )}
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

      {canRunPayroll && tab === 'payslips' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Concurrent Monthly Payroll Batch</h2>
              <p className="text-xs text-slate-500">
                Runs per-employee isolated REQUIRES_NEW transactions via bounded batchExecutor
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={2020}
                max={2100}
                value={payYear}
                onChange={(e) => setPayYear(Number(e.target.value))}
                className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
              />
              <select
                value={payMonth}
                onChange={(e) => setPayMonth(Number(e.target.value))}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    Month {String(m).padStart(2, '0')}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={batchMutation.isPending}
                onClick={() => batchMutation.mutate()}
                className="rounded-lg bg-indigo-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {batchMutation.isPending ? 'Running Batch…' : '⚡ Run Monthly Payroll'}
              </button>
            </div>
          </div>

          {batchResults && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
              {batchResults.map((r) => (
                <div key={r.employeeId} className="flex justify-between">
                  <span className="font-medium text-slate-800">{r.employeeName}</span>
                  <span
                    className={
                      r.status === 'CREATED'
                        ? 'text-emerald-700 font-semibold'
                        : r.status === 'SKIPPED'
                          ? 'text-slate-500'
                          : 'text-red-700'
                    }
                  >
                    {r.status} {r.netPay != null ? `(Net $${r.netPay})` : ''} — {r.message}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'structures' && isPayrollAdmin ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-2">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3 text-right">Base</th>
                  <th className="px-4 py-3 text-right">Allowances</th>
                  <th className="px-4 py-3 text-right">Tax %</th>
                  <th className="px-4 py-3 text-right">Effective</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {structures.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{s.employeeName}</div>
                      <div className="text-xs text-slate-400">{s.employeeCode}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900">
                      {s.currency} {s.baseSalary}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      {s.currency} {s.housingAllowance + s.transportAllowance + s.otherAllowances}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">{s.taxDeductionPercent}%</td>
                    <td className="px-4 py-3 text-right text-xs text-slate-500">{s.effectiveFrom}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleSaveStructure}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-5"
          >
            <h2 className="text-base font-semibold text-slate-900">Configure Salary Structure</h2>
            <select
              required
              value={empId}
              onChange={(e) => setEmpId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Select employee</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.fullName} ({e.employeeCode})
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                required
                placeholder="Base Salary"
                value={baseSalary}
                onChange={(e) => setBaseSalary(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                placeholder="Housing"
                value={housingAllowance}
                onChange={(e) => setHousingAllowance(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                placeholder="Transport"
                value={transportAllowance}
                onChange={(e) => setTransportAllowance(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                placeholder="Tax %"
                value={taxPercent}
                onChange={(e) => setTaxPercent(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                placeholder="Other Deductions"
                value={otherDeductions}
                onChange={(e) => setOtherDeductions(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="date"
                required
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={structureMutation.isPending}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Save Salary Structure
            </button>
          </form>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3 text-right">Gross</th>
                <th className="px-4 py-3 text-right">Deductions</th>
                <th className="px-4 py-3 text-right">Net Pay</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedPayslips.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                    No payslips generated yet.
                  </td>
                </tr>
              ) : (
                displayedPayslips.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{p.employeeName}</div>
                      <div className="text-xs text-slate-400">{p.employeeCode}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">
                      {p.payYear}-{String(p.payMonth).padStart(2, '0')}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700">
                      {p.currency} {p.grossPay}
                    </td>
                    <td className="px-4 py-3 text-right text-red-600">
                      -{p.currency} {p.totalDeductions}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                      {p.currency} {p.netPay}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          p.status === 'PAID'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handlePrintPayslip(p.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-700"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Print
                        </button>
                        {canRunPayroll && tab === 'payslips' && p.status === 'GENERATED' && (
                          <button
                            type="button"
                            onClick={() => paidMutation.mutate(p.id)}
                            className="text-xs font-medium text-indigo-600 hover:underline"
                          >
                            Mark Paid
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
      )}
    </div>
  );
}
