import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { fetchBillingAnalytics } from '../lib/api';

export function AnalyticsPage() {
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 8)}01`;

  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(today);

  const { data, isLoading } = useQuery({
    queryKey: ['billing-analytics', from, to],
    queryFn: () => fetchBillingAnalytics(from, to),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Executive &amp; Finance Analytics</h1>
          <p className="text-sm text-slate-500">
            Billable utilization rollups and unpaid invoice aging
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          />
        </div>
      </div>

      {isLoading || !data ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading analytics…
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs uppercase text-slate-500">Total Invoiced</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">${data.totalInvoiced}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs uppercase text-slate-500">Collected</div>
              <div className="mt-1 text-2xl font-bold text-emerald-700">${data.totalCollected}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs uppercase text-slate-500">Outstanding</div>
              <div className="mt-1 text-2xl font-bold text-amber-700">${data.totalOutstanding}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs uppercase text-slate-500">Org Billable Utilization</div>
              <div className="mt-1 text-2xl font-bold text-indigo-700">{data.orgUtilizationPercent}%</div>
              <div className="mt-1 text-xs text-slate-500">
                {data.orgBillableHours}h billable / {data.orgNonBillableHours}h non-billable
              </div>
            </div>
          </div>

          {data.employeeUtilization.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="mb-3 font-semibold text-slate-900">Billable vs. Non-Billable Hours by Employee</div>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.employeeUtilization} margin={{ top: 5, right: 16, left: -10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="employeeName" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="billableHours" name="Billable (h)" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="nonBillableHours" name="Non-Billable (h)" stackId="a" fill="#94a3b8" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Employee Utilization */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-4 py-3 font-semibold text-slate-900">
                Employee Utilization
              </div>
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Employee</th>
                    <th className="px-4 py-2.5 text-right">Billable</th>
                    <th className="px-4 py-2.5 text-right">Total</th>
                    <th className="px-4 py-2.5 text-right">Util %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.employeeUtilization.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                        No timesheet hours in this date range.
                      </td>
                    </tr>
                  ) : (
                    data.employeeUtilization.map((eu) => (
                      <tr key={eu.employeeId}>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-900">{eu.employeeName}</div>
                          <div className="text-xs text-slate-400">{eu.departmentName}</div>
                        </td>
                        <td className="px-4 py-2.5 text-right text-emerald-700 font-medium">
                          {eu.billableHours}h
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-700">{eu.totalHours}h</td>
                        <td className="px-4 py-2.5 text-right font-semibold text-indigo-700">
                          {eu.utilizationPercent}%
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Unpaid Invoice Aging & Department Rollup */}
            <div className="space-y-6">
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="border-b border-slate-200 px-4 py-3 font-semibold text-slate-900">
                  Unpaid Invoice Aging
                </div>
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Bucket</th>
                      <th className="px-4 py-2.5 text-right">Invoices</th>
                      <th className="px-4 py-2.5 text-right">Outstanding</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.invoiceAging.map((b) => (
                      <tr key={b.bucket}>
                        <td className="px-4 py-2.5 font-medium text-slate-800">{b.bucket}</td>
                        <td className="px-4 py-2.5 text-right text-slate-600">{b.invoiceCount}</td>
                        <td className="px-4 py-2.5 text-right font-semibold text-slate-900">
                          ${b.outstandingAmount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="border-b border-slate-200 px-4 py-3 font-semibold text-slate-900">
                  Department Billable Ratios
                </div>
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Department</th>
                      <th className="px-4 py-2.5 text-right">Billable / Total</th>
                      <th className="px-4 py-2.5 text-right">Ratio</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.departmentUtilization.map((d) => (
                      <tr key={d.departmentName}>
                        <td className="px-4 py-2.5 font-medium text-slate-900">{d.departmentName}</td>
                        <td className="px-4 py-2.5 text-right text-slate-700">
                          {d.billableHours}h / {d.totalHours}h
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-indigo-700">
                          {d.billableRatioPercent}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
