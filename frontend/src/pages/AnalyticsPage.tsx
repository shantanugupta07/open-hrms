import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Download, TrendingUp, Users } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuth } from '../context/AuthContext';
import { fetchBillingAnalytics, fetchProfitabilityAnalytics } from '../lib/api';
import { exportToCsv } from '../lib/exportCsv';
import type { MarginHealthStatus } from '../lib/types';

function formatCurrency(val: number): string {
  const abs = Math.abs(val);
  const formatted = abs.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return val < 0 ? `-$${formatted}` : `$${formatted}`;
}

function healthBadgeStyle(status: MarginHealthStatus): { dot: string; label: string; badge: string } {
  switch (status) {
    case 'HEALTHY':
      return {
        dot: 'bg-[#1B4D3E] dark:bg-[#4E9F80]',
        label: 'Healthy',
        badge:
          'border-[#1B4D3E]/25 bg-[#E7F0EC] text-[#1B4D3E] dark:border-[#4E9F80]/30 dark:bg-[#1E3B30] dark:text-[#8CE0B8]',
      };
    case 'WATCH':
      return {
        dot: 'bg-[#C99738]',
        label: 'Watch',
        badge:
          'border-[#C99738]/35 bg-[#FBF4E4] text-[#8F6518] dark:border-[#C99738]/35 dark:bg-[#2F2513] dark:text-[#F0C478]',
      };
    case 'AT_RISK':
      return {
        dot: 'bg-[#C45D3E]',
        label: 'At Risk',
        badge:
          'border-[#C45D3E]/30 bg-[#FBECE7] text-[#A84A2E] dark:border-[#C45D3E]/35 dark:bg-[#311B16] dark:text-[#F29B8E]',
      };
    default:
      return {
        dot: 'bg-[#8B8275]',
        label: 'Internal',
        badge:
          'border-[#D8CFC0] bg-[#EFEAE0] text-[#5E584F] dark:border-[#36312A] dark:bg-[#24211D] dark:text-[#ACA396]',
      };
  }
}

export function AnalyticsPage() {
  const { hasAnyRole } = useAuth();
  const canViewProfitability = hasAnyRole('ADMIN', 'FINANCE');

  const today = new Date().toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 8)}01`;
  const yearStart = `${today.slice(0, 5)}01-01`;

  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(today);
  const [activeTab, setActiveTab] = useState<'profitability' | 'utilization'>(
    canViewProfitability ? 'profitability' : 'utilization',
  );

  const { data: overview, isLoading: overviewLoading } = useQuery({
    queryKey: ['billing-analytics', from, to],
    queryFn: () => fetchBillingAnalytics(from, to),
  });

  const { data: profitability, isLoading: profitLoading } = useQuery({
    queryKey: ['profitability-analytics', from, to],
    queryFn: () => fetchProfitabilityAnalytics(from, to),
    enabled: canViewProfitability,
  });

  function applyPreset(preset: 'month' | '30d' | 'ytd') {
    if (preset === 'month') {
      setFrom(monthStart);
      setTo(today);
    } else if (preset === '30d') {
      const d = new Date();
      d.setUTCDate(d.getUTCDate() - 30);
      setFrom(d.toISOString().slice(0, 10));
      setTo(today);
    } else {
      setFrom(yearStart);
      setTo(today);
    }
  }

  function handleExportCsv() {
    if (activeTab === 'profitability' && profitability) {
      exportToCsv(
        `openorg-profitability-${from}-to-${to}.csv`,
        [
          'Project Code',
          'Project Name',
          'Client',
          'Type',
          'Billable Hours',
          'Internal Hours',
          'Effective Rate ($/h)',
          'Accrued Revenue ($)',
          'Invoiced ($)',
          'Delivery Cost ($)',
          'Gross Profit ($)',
          'Gross Margin (%)',
          'Health',
        ],
        profitability.projects.map((p) => [
          p.projectCode,
          p.projectName,
          p.clientName,
          p.projectType,
          p.billableHours,
          p.nonBillableHours,
          p.effectiveHourlyRate,
          p.accruedRevenue,
          p.invoicedAmount,
          p.deliveryCost,
          p.grossProfit,
          p.grossMarginPercent,
          p.healthStatus,
        ]),
      );
    } else if (overview) {
      exportToCsv(
        `openorg-utilization-${from}-to-${to}.csv`,
        ['Employee Code', 'Employee', 'Department', 'Billable Hours', 'Non-Billable Hours', 'Total Hours', 'Utilization %'],
        overview.employeeUtilization.map((eu) => [
          eu.employeeCode,
          eu.employeeName,
          eu.departmentName,
          eu.billableHours,
          eu.nonBillableHours,
          eu.totalHours,
          eu.utilizationPercent,
        ]),
      );
    }
  }

  const unbilledRevenue = profitability
    ? Math.max(0, Number(profitability.totalAccruedRevenue) - Number(profitability.totalInvoicedAmount))
    : 0;

  return (
    <div className="space-y-6">
      {/* Editorial Header & Date Range Controls */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5DEC9] pb-5 dark:border-[#2A2621]">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-widest text-[#8B8275]">
            Executive Intelligence
          </div>
          <h1 className="mt-0.5 font-editorial text-3xl font-semibold tracking-tight text-[#1A1815] dark:text-[#F4EFE6]">
            Finance &amp; Profitability Studio
          </h1>
          <p className="mt-1 text-sm text-[#665F55] dark:text-[#9A9184]">
            Live project margins uniting payroll cost, billable rate cards, and client invoicing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-[#E2DAC8] bg-[#FDFCF9] p-1 text-xs dark:border-[#2E2A24] dark:bg-[#1B1916]">
            <button
              type="button"
              onClick={() => applyPreset('month')}
              className={`rounded-full px-3 py-1 font-medium transition ${
                from === monthStart && to === today
                  ? 'bg-[#1B4D3E] text-[#FDFCF9] dark:bg-[#2C6E58]'
                  : 'text-[#665F55] hover:text-[#1A1815] dark:text-[#ACA396]'
              }`}
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => applyPreset('30d')}
              className="rounded-full px-3 py-1 font-medium text-[#665F55] transition hover:text-[#1A1815] dark:text-[#ACA396]"
            >
              30d
            </button>
            <button
              type="button"
              onClick={() => applyPreset('ytd')}
              className={`rounded-full px-3 py-1 font-medium transition ${
                from === yearStart && to === today
                  ? 'bg-[#1B4D3E] text-[#FDFCF9] dark:bg-[#2C6E58]'
                  : 'text-[#665F55] hover:text-[#1A1815] dark:text-[#ACA396]'
              }`}
            >
              YTD
            </button>
          </div>

          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="rounded-full border border-[#D8CFC0] bg-[#FDFCF9] px-3 py-1.5 font-mono text-xs text-[#1A1815] dark:border-[#36312A] dark:bg-[#1B1916] dark:text-[#F4EFE6]"
          />
          <span className="font-mono text-[11px] text-[#8B8275]">to</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="rounded-full border border-[#D8CFC0] bg-[#FDFCF9] px-3 py-1.5 font-mono text-xs text-[#1A1815] dark:border-[#36312A] dark:bg-[#1B1916] dark:text-[#F4EFE6]"
          />

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D8CFC0] bg-[#FDFCF9] px-3.5 py-1.5 text-xs font-semibold text-[#2D2924] transition hover:border-[#1B4D3E] hover:text-[#1B4D3E] dark:border-[#36312A] dark:bg-[#1B1916] dark:text-[#E6DFD3]"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Role-Aware Studio Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-[#E2DAC8] bg-[#EFEAE0]/70 p-1 dark:border-[#2E2A24] dark:bg-[#1B1916]">
          {canViewProfitability && (
            <button
              type="button"
              onClick={() => setActiveTab('profitability')}
              className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                activeTab === 'profitability'
                  ? 'bg-[#1B4D3E] text-[#FDFCF9] shadow-xs dark:bg-[#2C6E58]'
                  : 'text-[#5E584F] hover:text-[#1A1815] dark:text-[#ACA396]'
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" />
              Profitability &amp; Margins
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('utilization')}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              activeTab === 'utilization'
                ? 'bg-[#1B4D3E] text-[#FDFCF9] shadow-xs dark:bg-[#2C6E58]'
                : 'text-[#5E584F] hover:text-[#1A1815] dark:text-[#ACA396]'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Utilization &amp; Invoice Aging
          </button>
        </div>

        {activeTab === 'profitability' && profitability && (
          <span className="font-mono text-[11px] text-[#8B8275]">
            Cost basis: active monthly gross ÷ {profitability.monthlyWorkHoursBasis}h/mo
          </span>
        )}
      </div>

      {/* TAB 1: PROFITABILITY & MARGINS (ADMIN & FINANCE) */}
      {activeTab === 'profitability' && canViewProfitability && (
        <>
          {profitLoading || !profitability ? (
            <div className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-10 text-center text-sm text-[#7A7267] dark:border-[#2E2A24] dark:bg-[#1B1916]">
              Computing live project margins…
            </div>
          ) : (
            <div className="space-y-6">
              {profitability.missingSalaryStructureCount > 0 && (
                <div className="flex items-center gap-3 rounded-2xl border border-[#C99738]/40 bg-[#FBF4E4] px-4 py-3 text-xs text-[#7D5814] dark:border-[#C99738]/35 dark:bg-[#2A2213] dark:text-[#F0C478]">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[#C99738]" />
                  <span>
                    <strong>{profitability.missingSalaryStructureCount}</strong> employee(s) with logged hours in this
                    range have no active Payroll salary structure—delivery cost may be understated.
                  </span>
                </div>
              )}

              {/* 4-Card KPI Strip */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="relative overflow-hidden rounded-3xl bg-[#15362C] p-5 text-[#F5F2EB] shadow-xs dark:border dark:border-[#2B4F42]">
                  <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-[#E8B87D]/15 blur-2xl" />
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#A7C4B8]">
                    Blended Gross Margin
                  </div>
                  <div className="mt-2 font-editorial text-4xl font-semibold tabular-nums text-[#FDFCF9]">
                    {profitability.blendedMarginPercent}%
                  </div>
                  <div className="mt-1.5 font-mono text-xs text-[#E8B87D]">
                    Profit: {formatCurrency(Number(profitability.totalGrossProfit))}
                  </div>
                </div>

                <div className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-5 dark:border-[#2E2A24] dark:bg-[#1B1916]">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#8B8275]">
                    Accrued Billable Revenue
                  </div>
                  <div className="mt-2 font-editorial text-3xl font-semibold tabular-nums text-[#1B4D3E] dark:text-[#7CC8AA]">
                    {formatCurrency(Number(profitability.totalAccruedRevenue))}
                  </div>
                  <div className="mt-1.5 font-mono text-[11px] text-[#7A7267]">
                    From approved &amp; logged billable hours
                  </div>
                </div>

                <div className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-5 dark:border-[#2E2A24] dark:bg-[#1B1916]">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#8B8275]">
                    Payroll Delivery Cost
                  </div>
                  <div className="mt-2 font-editorial text-3xl font-semibold tabular-nums text-[#C45D3E]">
                    {formatCurrency(Number(profitability.totalDeliveryCost))}
                  </div>
                  <div className="mt-1.5 font-mono text-[11px] text-[#7A7267]">
                    Includes billable + internal rework hours
                  </div>
                </div>

                <div className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-5 dark:border-[#2E2A24] dark:bg-[#1B1916]">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#8B8275]">
                    Invoiced vs. Unbilled
                  </div>
                  <div className="mt-2 font-editorial text-3xl font-semibold tabular-nums text-[#1A1815] dark:text-[#F4EFE6]">
                    {formatCurrency(Number(profitability.totalInvoicedAmount))}
                  </div>
                  <div className="mt-1.5 font-mono text-[11px] text-[#7A7267]">
                    Unbilled WIP: {formatCurrency(unbilledRevenue)}
                  </div>
                </div>
              </div>

              {/* Revenue vs Cost Chart by Project */}
              {profitability.projects.length > 0 && (
                <section className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-6 dark:border-[#2E2A24] dark:bg-[#1B1916]">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-widest text-[#8B8275]">
                        Unit Economics
                      </span>
                      <h2 className="font-editorial text-lg font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                        Accrued Revenue vs. Delivery Payroll Cost by Project
                      </h2>
                    </div>
                  </div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={profitability.projects}
                        margin={{ top: 8, right: 16, left: 0, bottom: 8 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#EFE9DC" vertical={false} />
                        <XAxis
                          dataKey="projectName"
                          tick={{ fontSize: 11, fill: '#7A7267' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fontSize: 11, fill: '#7A7267' }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={(v) => `$${v}`}
                        />
                        <Tooltip formatter={(val) => [formatCurrency(Number(val)), '']} />
                        <Legend />
                        <Bar
                          dataKey="accruedRevenue"
                          name="Accrued Revenue ($)"
                          fill="#1B4D3E"
                          radius={[6, 6, 0, 0]}
                        />
                        <Bar
                          dataKey="deliveryCost"
                          name="Delivery Cost ($)"
                          fill="#C45D3E"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>
              )}

              {/* Client Profitability Rollup Cards */}
              {profitability.clients.length > 0 && (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {profitability.clients.map((c) => {
                    const style = healthBadgeStyle(c.healthStatus);
                    return (
                      <div
                        key={c.clientId}
                        className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-5 dark:border-[#2E2A24] dark:bg-[#1B1916]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-mono text-[10px] uppercase tracking-widest text-[#8B8275]">
                              {c.clientCode} · {c.projectCount} {c.projectCount === 1 ? 'project' : 'projects'}
                            </div>
                            <h3 className="mt-0.5 font-editorial text-lg font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                              {c.clientName}
                            </h3>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${style.badge}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                            {style.label}
                          </span>
                        </div>

                        <div className="mt-4 flex items-baseline justify-between border-t border-[#EFE9DC] pt-3 dark:border-[#28241F]">
                          <div>
                            <div className="font-mono text-[10px] uppercase text-[#8B8275]">Gross Margin</div>
                            <div className="font-editorial text-2xl font-semibold tabular-nums text-[#1A1815] dark:text-[#F4EFE6]">
                              {c.grossMarginPercent}%
                            </div>
                          </div>
                          <div className="text-right font-mono text-xs">
                            <div className="text-[#1B4D3E] dark:text-[#7CC8AA]">
                              Rev {formatCurrency(Number(c.accruedRevenue))}
                            </div>
                            <div className="text-[#C45D3E]">
                              Cost {formatCurrency(Number(c.deliveryCost))}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Project Profitability Ledger Table */}
              <section className="overflow-hidden rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] dark:border-[#2E2A24] dark:bg-[#1B1916]">
                <div className="flex items-center justify-between border-b border-[#EFE9DC] px-6 py-4 dark:border-[#28241F]">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-widest text-[#8B8275]">
                      Detailed Ledger
                    </span>
                    <h2 className="font-editorial text-lg font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                      Project Profitability Breakdown
                    </h2>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#F5F2EB] font-mono text-[10px] uppercase tracking-wider text-[#7A7267] dark:bg-[#151311]">
                      <tr>
                        <th className="px-5 py-3">Project / Client</th>
                        <th className="px-4 py-3 text-right">Hours</th>
                        <th className="px-4 py-3 text-right">Eff. Rate</th>
                        <th className="px-4 py-3 text-right">Accrued Rev</th>
                        <th className="px-4 py-3 text-right">Payroll Cost</th>
                        <th className="px-4 py-3 text-right">Gross Profit</th>
                        <th className="px-4 py-3 text-right">Margin</th>
                        <th className="px-5 py-3 text-right">Health</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE9DC] dark:divide-[#28241F]">
                      {profitability.projects.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="px-6 py-10 text-center text-sm text-[#8B8275]">
                            No timesheet activity recorded in this date range. Try expanding to YTD.
                          </td>
                        </tr>
                      ) : (
                        profitability.projects.map((p) => {
                          const style = healthBadgeStyle(p.healthStatus);
                          const clampedMargin = Math.max(0, Math.min(100, Number(p.grossMarginPercent)));
                          return (
                            <tr key={p.projectId} className="hover:bg-[#F7F4EE]/70 dark:hover:bg-[#221F1B]">
                              <td className="px-5 py-3.5">
                                <div className="font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                                  {p.projectName}
                                </div>
                                <div className="font-mono text-[11px] text-[#7A7267]">
                                  {p.projectCode} · {p.clientName}
                                </div>
                              </td>
                              <td className="px-4 py-3.5 text-right font-mono text-xs">
                                <div className="font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                                  {p.billableHours}h
                                </div>
                                {Number(p.nonBillableHours) > 0 && (
                                  <div className="text-[10px] text-[#8B8275]">+{p.nonBillableHours}h int</div>
                                )}
                              </td>
                              <td className="px-4 py-3.5 text-right font-mono text-xs text-[#5E584F] dark:text-[#ACA396]">
                                {Number(p.effectiveHourlyRate) > 0 ? `$${p.effectiveHourlyRate}/h` : '—'}
                              </td>
                              <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold text-[#1B4D3E] dark:text-[#7CC8AA]">
                                {formatCurrency(Number(p.accruedRevenue))}
                              </td>
                              <td className="px-4 py-3.5 text-right font-mono text-xs text-[#C45D3E]">
                                {formatCurrency(Number(p.deliveryCost))}
                              </td>
                              <td
                                className={`px-4 py-3.5 text-right font-mono text-xs font-semibold ${
                                  Number(p.grossProfit) >= 0
                                    ? 'text-[#1A1815] dark:text-[#F4EFE6]'
                                    : 'text-[#C45D3E]'
                                }`}
                              >
                                {formatCurrency(Number(p.grossProfit))}
                              </td>
                              <td className="px-4 py-3.5 text-right">
                                {p.healthStatus === 'INTERNAL' ? (
                                  <span className="font-mono text-xs text-[#8B8275]">—</span>
                                ) : (
                                  <div className="inline-flex flex-col items-end gap-1">
                                    <span className="font-mono text-xs font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                                      {p.grossMarginPercent}%
                                    </span>
                                    <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[#EFEAE0] dark:bg-[#2A2621]">
                                      <div
                                        className={`h-full rounded-full ${style.dot}`}
                                        style={{ width: `${clampedMargin}%` }}
                                      />
                                    </div>
                                  </div>
                                )}
                              </td>
                              <td className="px-5 py-3.5 text-right">
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${style.badge}`}
                                >
                                  <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                                  {style.label}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </>
      )}

      {/* TAB 2: UTILIZATION & INVOICE AGING (ADMIN, FINANCE & MANAGER) */}
      {activeTab === 'utilization' && (
        <>
          {overviewLoading || !overview ? (
            <div className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-10 text-center text-sm text-[#7A7267] dark:border-[#2E2A24] dark:bg-[#1B1916]">
              Loading utilization analytics…
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-5 dark:border-[#2E2A24] dark:bg-[#1B1916]">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#8B8275]">
                    Total Invoiced
                  </div>
                  <div className="mt-2 font-editorial text-3xl font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                    {formatCurrency(Number(overview.totalInvoiced))}
                  </div>
                </div>
                <div className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-5 dark:border-[#2E2A24] dark:bg-[#1B1916]">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#8B8275]">
                    Collected
                  </div>
                  <div className="mt-2 font-editorial text-3xl font-semibold text-[#1B4D3E] dark:text-[#7CC8AA]">
                    {formatCurrency(Number(overview.totalCollected))}
                  </div>
                </div>
                <div className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-5 dark:border-[#2E2A24] dark:bg-[#1B1916]">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#8B8275]">
                    Outstanding
                  </div>
                  <div className="mt-2 font-editorial text-3xl font-semibold text-[#C45D3E]">
                    {formatCurrency(Number(overview.totalOutstanding))}
                  </div>
                </div>
                <div className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-5 dark:border-[#2E2A24] dark:bg-[#1B1916]">
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[#8B8275]">
                    Org Billable Utilization
                  </div>
                  <div className="mt-2 font-editorial text-3xl font-semibold text-[#1B4D3E] dark:text-[#7CC8AA]">
                    {overview.orgUtilizationPercent}%
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-[#7A7267]">
                    {overview.orgBillableHours}h billable / {overview.orgNonBillableHours}h internal
                  </div>
                </div>
              </div>

              {overview.employeeUtilization.length > 0 && (
                <div className="rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] p-6 dark:border-[#2E2A24] dark:bg-[#1B1916]">
                  <h2 className="mb-4 font-editorial text-lg font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                    Billable vs. Internal Hours by Employee
                  </h2>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={overview.employeeUtilization}
                        margin={{ top: 5, right: 16, left: -10, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#EFE9DC" vertical={false} />
                        <XAxis dataKey="employeeName" tick={{ fontSize: 11, fill: '#7A7267' }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: '#7A7267' }} axisLine={false} tickLine={false} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="billableHours" name="Billable (h)" stackId="a" fill="#1B4D3E" />
                        <Bar dataKey="nonBillableHours" name="Internal (h)" stackId="a" fill="#D4C9B4" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              <div className="grid gap-6 lg:grid-cols-2">
                {/* Employee Utilization */}
                <div className="overflow-hidden rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] dark:border-[#2E2A24] dark:bg-[#1B1916]">
                  <div className="border-b border-[#EFE9DC] px-5 py-4 font-editorial text-base font-semibold text-[#1A1815] dark:border-[#28241F] dark:text-[#F4EFE6]">
                    Employee Utilization
                  </div>
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#F5F2EB] font-mono text-[10px] uppercase tracking-wider text-[#7A7267] dark:bg-[#151311]">
                      <tr>
                        <th className="px-5 py-2.5">Employee</th>
                        <th className="px-4 py-2.5 text-right">Billable</th>
                        <th className="px-4 py-2.5 text-right">Total</th>
                        <th className="px-5 py-2.5 text-right">Util %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE9DC] dark:divide-[#28241F]">
                      {overview.employeeUtilization.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-5 py-6 text-center text-[#8B8275]">
                            No timesheet hours in this date range.
                          </td>
                        </tr>
                      ) : (
                        overview.employeeUtilization.map((eu) => (
                          <tr key={eu.employeeId}>
                            <td className="px-5 py-3">
                              <div className="font-medium text-[#1A1815] dark:text-[#F4EFE6]">{eu.employeeName}</div>
                              <div className="text-xs text-[#8B8275]">{eu.departmentName}</div>
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-[#1B4D3E] dark:text-[#7CC8AA]">
                              {eu.billableHours}h
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-xs text-[#5E584F] dark:text-[#ACA396]">
                              {eu.totalHours}h
                            </td>
                            <td className="px-5 py-3 text-right font-mono text-xs font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                              {eu.utilizationPercent}%
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Department Rollup & Invoice Aging */}
                <div className="space-y-6">
                  <div className="overflow-hidden rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] dark:border-[#2E2A24] dark:bg-[#1B1916]">
                    <div className="border-b border-[#EFE9DC] px-5 py-4 font-editorial text-base font-semibold text-[#1A1815] dark:border-[#28241F] dark:text-[#F4EFE6]">
                      Department Utilization
                    </div>
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#F5F2EB] font-mono text-[10px] uppercase tracking-wider text-[#7A7267] dark:bg-[#151311]">
                        <tr>
                          <th className="px-5 py-2.5">Department</th>
                          <th className="px-4 py-2.5 text-right">Billable</th>
                          <th className="px-4 py-2.5 text-right">Total</th>
                          <th className="px-5 py-2.5 text-right">Ratio</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE9DC] dark:divide-[#28241F]">
                        {overview.departmentUtilization.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-5 py-6 text-center text-[#8B8275]">
                              No department activity in this range.
                            </td>
                          </tr>
                        ) : (
                          overview.departmentUtilization.map((d) => (
                            <tr key={d.departmentName}>
                              <td className="px-5 py-3 font-medium text-[#1A1815] dark:text-[#F4EFE6]">
                                {d.departmentName}
                              </td>
                              <td className="px-4 py-3 text-right font-mono text-xs text-[#1B4D3E] dark:text-[#7CC8AA]">
                                {d.billableHours}h
                              </td>
                              <td className="px-4 py-3 text-right font-mono text-xs text-[#5E584F] dark:text-[#ACA396]">
                                {d.totalHours}h
                              </td>
                              <td className="px-5 py-3 text-right font-mono text-xs font-semibold text-[#1A1815] dark:text-[#F4EFE6]">
                                {d.billableRatioPercent}%
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="overflow-hidden rounded-3xl border border-[#E5DEC9] bg-[#FDFCF9] dark:border-[#2E2A24] dark:bg-[#1B1916]">
                    <div className="border-b border-[#EFE9DC] px-5 py-4 font-editorial text-base font-semibold text-[#1A1815] dark:border-[#28241F] dark:text-[#F4EFE6]">
                      Unpaid Invoice Aging
                    </div>
                    <table className="w-full text-left text-sm">
                      <thead className="bg-[#F5F2EB] font-mono text-[10px] uppercase tracking-wider text-[#7A7267] dark:bg-[#151311]">
                        <tr>
                          <th className="px-5 py-2.5">Aging Bucket</th>
                          <th className="px-4 py-2.5 text-right">Invoices</th>
                          <th className="px-5 py-2.5 text-right">Outstanding</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE9DC] dark:divide-[#28241F]">
                        {overview.invoiceAging.map((b) => (
                          <tr key={b.bucket}>
                            <td className="px-5 py-3 font-medium text-[#1A1815] dark:text-[#F4EFE6]">
                              {b.bucket}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-xs text-[#5E584F] dark:text-[#ACA396]">
                              {b.invoiceCount}
                            </td>
                            <td className="px-5 py-3 text-right font-mono text-xs font-semibold text-[#C45D3E]">
                              {formatCurrency(Number(b.outstandingAmount))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
