'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { fetchFinancialReport } from '@/lib/api';
import type { FinancialPeriod, FinancialReport } from '@/types';
import { formatCurrency } from '@/lib/utils';
import {
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Download,
  Award,
  AlertTriangle,
  Clock,
  CreditCard,
  DollarSign,
  QrCode,
  Receipt,
  Loader2,
  AlertCircle,
  BarChart3,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

const PERIODS: { key: FinancialPeriod; label: string; short: string }[] = [
  { key: 'daily', label: 'Daily (Today)', short: 'Daily' },
  { key: 'weekly', label: 'Weekly (7 Days)', short: 'Weekly' },
  { key: 'monthly', label: 'Monthly (30 Days)', short: 'Monthly' },
  { key: 'all', label: 'All Time', short: 'All Time' },
];

export default function AdminFinancialsPage() {
  const [period, setPeriod] = useState<FinancialPeriod>('monthly');
  const [report, setReport] = useState<FinancialReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [trendExpanded, setTrendExpanded] = useState(false);

  const loadReport = useCallback((targetPeriod: FinancialPeriod) => {
    setLoading(true);
    setError(null);
    fetchFinancialReport(targetPeriod)
      .then((data) => setReport(data))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load financial report'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let active = true;
    fetchFinancialReport(period)
      .then((data) => {
        if (!active) return;
        setReport(data);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load financial report');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [period]);

  const orderedTrend = useMemo(() => {
    if (!report?.trend?.length) return [];
    return [...report.trend].reverse();
  }, [report]);

  const visibleTrend = useMemo(() => {
    if (trendExpanded || orderedTrend.length <= 5) return orderedTrend;
    return orderedTrend.slice(0, 5);
  }, [orderedTrend, trendExpanded]);

  const maxTrendRev = useMemo(() => {
    if (!orderedTrend.length) return 1;
    return Math.max(1, ...orderedTrend.map((t) => t.grossSubtotal || t.paidRevenue || 0));
  }, [orderedTrend]);

  const exportCsv = () => {
    if (!report) return;
    const rows: string[][] = [
      ['Report Period', report.periodLabel],
      ['Paid Revenue (Subtotal)', String(report.summary.paidSubtotal)],
      ['GST Collected (5%)', String(report.summary.paidGst)],
      ['Paid Grand Total', String(report.summary.paidGrandTotal)],
      ['Pending Collection', String(report.summary.pendingGrandTotal)],
      ['Average Order Value', String(report.summary.averageOrderValue)],
      ['Total Orders', String(report.summary.totalOrders)],
      ['Cancelled Orders', String(report.summary.cancelledOrders)],
      [],
      ['Top Performing Items', 'Category', 'Units Sold', 'Revenue', 'Revenue Share %'],
      ...report.topPerformers.map((i) => [
        `"${i.name.replace(/"/g, '""')}"`,
        `"${i.category}"`,
        String(i.unitsSold),
        String(i.revenue),
        String(i.revenueSharePct),
      ]),
      [],
      ['Items Needing Review', 'Category', 'Units Sold', 'In Stock', 'Review Reason'],
      ...report.needsReview.map((i) => [
        `"${i.name.replace(/"/g, '""')}"`,
        `"${i.category}"`,
        String(i.unitsSold),
        i.inStock ? 'Yes' : 'No',
        `"${(i.reviewReason || '').replace(/"/g, '""')}"`,
      ]),
    ];

    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `digimenu-financial-report-${report.period}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const s = report?.summary;

  return (
    <div>
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-800 flex items-center gap-2">
            <BarChart3 className="text-orange-500" size={24} />
            Financial Reports &amp; Item Analytics
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Daily, weekly, and monthly revenue, GST tax, payment breakdown, top sellers &amp; items needing review.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-gray-200/80 p-1 rounded-xl text-xs font-bold overflow-x-auto max-w-full">
            {PERIODS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => {
                  setLoading(true);
                  setTrendExpanded(false);
                  setPeriod(p.key);
                }}
                className={`px-3 py-2 rounded-lg whitespace-nowrap transition-all ${
                  period === p.key
                    ? 'bg-white text-orange-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <span className="hidden sm:inline">{p.label}</span>
                <span className="sm:hidden">{p.short}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => loadReport(period)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 px-3 py-2.5 rounded-xl shadow-sm"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>

          <button
            type="button"
            onClick={exportCsv}
            disabled={!report}
            className="inline-flex items-center gap-1.5 text-xs font-semibold bg-gray-900 hover:bg-black disabled:opacity-50 text-white px-3.5 py-2.5 rounded-xl shadow-sm"
          >
            <Download size={14} />
            Export CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-6 flex items-center justify-between text-sm">
          <span className="flex items-center gap-2">
            <AlertCircle size={16} /> {error}
          </span>
          <button onClick={() => loadReport(period)} className="text-xs font-bold bg-red-600 text-white px-3 py-1.5 rounded-lg">
            Retry
          </button>
        </div>
      )}

      {loading && !report ? (
        <div className="text-center py-20 text-gray-400 flex flex-col items-center">
          <Loader2 size={32} className="animate-spin text-orange-500 mb-2" />
          <p className="text-sm">Calculating financial report...</p>
        </div>
      ) : report && s ? (
        <div className="space-y-6">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 border-t-4 border-t-orange-500">
              <div className="flex items-center justify-between text-xs font-semibold text-gray-500">
                <span>Paid Revenue (incl. 5% GST)</span>
                {s.revenueGrowthPct !== null && (
                  <span
                    className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      s.revenueGrowthPct >= 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {s.revenueGrowthPct >= 0 ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
                    {s.revenueGrowthPct > 0 ? `+${s.revenueGrowthPct}%` : `${s.revenueGrowthPct}%`}
                  </span>
                )}
              </div>
              <p className="text-2xl font-extrabold text-gray-900 mt-1.5">
                {formatCurrency(s.paidGrandTotal)}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Net {formatCurrency(s.paidSubtotal)} + GST {formatCurrency(s.paidGst)}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 border-t-4 border-t-blue-500">
              <div className="flex items-center justify-between text-xs font-semibold text-gray-500">
                <span>Orders Volume</span>
                {s.orderGrowthPct !== null && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      s.orderGrowthPct >= 0 ? 'bg-blue-100 text-blue-700' : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {s.orderGrowthPct > 0 ? `+${s.orderGrowthPct}%` : `${s.orderGrowthPct}%`}
                  </span>
                )}
              </div>
              <p className="text-2xl font-extrabold text-gray-900 mt-1.5">{s.validOrders}</p>
              <p className="text-xs text-gray-500 mt-1">
                {s.paidOrders} paid · {s.unpaidOrders} unpaid · {s.cancelledOrders} cancelled
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 border-t-4 border-t-emerald-500">
              <div className="flex items-center justify-between text-xs font-semibold text-gray-500">
                <span>Avg Order Value</span>
                <Clock size={14} className="text-emerald-600" />
              </div>
              <p className="text-2xl font-extrabold text-gray-900 mt-1.5">
                {formatCurrency(s.averageOrderValue)}
              </p>
              <p className="text-xs text-gray-500 mt-1 truncate">
                Peak: <strong className="text-gray-700">{s.peakHourLabel}</strong>
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 border-t-4 border-t-amber-500">
              <div className="flex items-center justify-between text-xs font-semibold text-gray-500">
                <span>Pending Receivables</span>
                <Receipt size={14} className="text-amber-600" />
              </div>
              <p className="text-2xl font-extrabold text-amber-600 mt-1.5">
                {formatCurrency(s.pendingGrandTotal)}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {s.unpaidOrders} unsettled · Cancelled: {formatCurrency(s.cancelledAmount)}
              </p>
            </div>
          </div>

          {/* Revenue Trend Chart + Payment Methods */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
              <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                <div>
                  <h3 className="font-bold text-gray-800 text-base">Revenue &amp; Orders Trend</h3>
                  <p className="text-xs text-gray-500">{report.periodLabel}</p>
                </div>
                <span className="text-xs font-semibold text-gray-500">
                  Gross Orders Value: <strong className="text-gray-900">{formatCurrency(s.grossSubtotal)}</strong>
                </span>
              </div>

              {orderedTrend.length === 0 ? (
                <p className="text-xs text-gray-400 py-12 text-center">No revenue trend data for this period.</p>
              ) : (
                <>
                  <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                    {visibleTrend.map((b) => {
                      const widthPct = Math.round(((b.grossSubtotal || 0) / maxTrendRev) * 100);
                      return (
                        <div key={b.key} className="grid grid-cols-[84px_1fr_auto] sm:grid-cols-[110px_1fr_auto] items-center gap-3 text-xs">
                          <span className="font-medium text-gray-600 truncate">{b.label}</span>
                          <div className="h-6 bg-gray-100 rounded-lg overflow-hidden relative flex items-center">
                            <div
                              className="h-full bg-gradient-to-r from-orange-500 to-amber-400 rounded-lg transition-all"
                              style={{ width: `${Math.max(widthPct, b.orders > 0 ? 4 : 0)}%` }}
                            />
                          </div>
                          <span className="font-bold text-gray-800 whitespace-nowrap text-right">
                            {formatCurrency(b.paidRevenue)}{' '}
                            <span className="font-normal text-gray-400">({b.orders})</span>
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {orderedTrend.length > 5 && (
                    <button
                      type="button"
                      onClick={() => setTrendExpanded((prev) => !prev)}
                      aria-expanded={trendExpanded}
                      className="mt-4 w-full py-2 px-3 rounded-xl border border-dashed border-orange-200 bg-orange-50/60 hover:bg-orange-100/70 text-orange-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      {trendExpanded ? (
                        <>
                          <span>Show top 5 recent</span>
                          <ChevronUp size={15} />
                        </>
                      ) : (
                        <>
                          <span>Show remaining {orderedTrend.length - 5} entries ({orderedTrend.length} total)</span>
                          <ChevronDown size={15} />
                        </>
                      )}
                    </button>
                  )}
                </>
              )}
            </div>

            {/* Payment Mode & Order Status Breakdown */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-5">
              <div>
                <h3 className="font-bold text-gray-800 text-base mb-3">Payment Breakdown</h3>
                <div className="space-y-3">
                  {report.paymentMethods.map((pm) => (
                    <div key={pm.method} className="bg-gray-50 rounded-xl p-3 border border-gray-100">
                      <div className="flex items-center justify-between text-xs font-bold text-gray-800">
                        <span className="flex items-center gap-1.5 uppercase">
                          {pm.method === 'cash' && <DollarSign size={13} className="text-green-600" />}
                          {pm.method === 'upi' && <QrCode size={13} className="text-orange-600" />}
                          {pm.method === 'card' && <CreditCard size={13} className="text-blue-600" />}
                          {pm.method} ({pm.count})
                        </span>
                        <span>{formatCurrency(pm.grandTotal)}</span>
                      </div>
                      <div className="w-full h-1.5 bg-gray-200 rounded-full mt-2 overflow-hidden">
                        <div
                          className="h-full bg-orange-500 rounded-full"
                          style={{ width: `${pm.sharePct}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-gray-500 mt-1">
                        {pm.sharePct}% share · Net {formatCurrency(pm.subtotal)} + GST {formatCurrency(pm.gst)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-gray-100">
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                  Orders by Status
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  {report.orderStatuses.map((st) => (
                    <div key={st.status} className="bg-gray-50 px-3 py-2 rounded-lg text-xs flex justify-between items-center">
                      <span className="capitalize font-medium text-gray-600">{st.status}</span>
                      <span className="font-bold text-gray-900">{st.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Category Revenue Breakdown */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <h3 className="font-bold text-gray-800 text-base mb-1">Category Revenue Breakdown</h3>
            <p className="text-xs text-gray-500 mb-4">Sales contribution per menu category during {report.periodLabel}.</p>
            {report.categories.length === 0 ? (
              <p className="text-xs text-gray-400 py-6 text-center">No category sales recorded in this period.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {report.categories.map((cat) => (
                  <div key={cat.category} className="p-3.5 rounded-xl bg-gray-50 border border-gray-100">
                    <div className="flex items-center justify-between text-sm font-bold text-gray-800">
                      <span className="truncate">{cat.category}</span>
                      <span className="text-orange-600">{formatCurrency(cat.revenue)}</span>
                    </div>
                    <div className="w-full h-1.5 bg-gray-200 rounded-full my-2 overflow-hidden">
                      <div className="h-full bg-orange-500 rounded-full" style={{ width: `${cat.sharePct}%` }} />
                    </div>
                    <p className="text-xs text-gray-500">
                      {cat.unitsSold} unit(s) sold · {cat.sharePct}% of gross sales
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Item Performance: Performing Well vs Needs Review */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Performing Well */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 bg-green-50/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Award className="text-green-600" size={18} />
                  <div>
                    <h3 className="font-bold text-gray-800 text-sm">Top Performing Items</h3>
                    <p className="text-[11px] text-gray-500">Best-selling menu items by revenue &amp; units sold</p>
                  </div>
                </div>
                <span className="text-xs font-bold bg-green-100 text-green-700 px-2.5 py-0.5 rounded-full">
                  {report.topPerformers.length} items
                </span>
              </div>

              {report.topPerformers.length === 0 ? (
                <p className="text-xs text-gray-400 p-8 text-center">No item sales yet in this period.</p>
              ) : (
                <div className="divide-y divide-gray-100">
                  {report.topPerformers.map((item, idx) => (
                    <div key={`${item.name}-${idx}`} className="p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0 flex items-center gap-3">
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-extrabold flex-shrink-0 ${
                            idx === 0
                              ? 'bg-orange-500 text-white'
                              : idx < 3
                                ? 'bg-green-100 text-green-700'
                                : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-gray-900 truncate">{item.name}</p>
                          <p className="text-xs text-gray-500 truncate">
                            {item.category} · {item.unitsSold} sold across {item.orderAppearances} order(s)
                          </p>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="font-bold text-sm text-gray-900">{formatCurrency(item.revenue)}</p>
                        <p className="text-[11px] text-green-700 font-semibold">{item.revenueSharePct}% share</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Needs Review */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 bg-amber-50/60 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="text-amber-600" size={18} />
                  <div>
                    <h3 className="font-bold text-gray-800 text-sm">Items Needing Review</h3>
                    <p className="text-[11px] text-gray-500">Zero-sales, slow movers, or out-of-stock dishes</p>
                  </div>
                </div>
                <span className="text-xs font-bold bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full">
                  {report.needsReview.length} flagged
                </span>
              </div>

              {report.needsReview.length === 0 ? (
                <p className="text-xs text-green-700 bg-green-50/40 p-8 text-center font-medium">
                  All menu items are actively selling and in stock!
                </p>
              ) : (
                <div className="divide-y divide-gray-100">
                  {report.needsReview.map((item, idx) => (
                    <div key={`${item.name}-rev-${idx}`} className="p-4 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-sm text-gray-900 truncate">{item.name}</p>
                          {!item.inStock && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700">
                              Out of Stock
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {item.category} · Price {formatCurrency(item.price)}
                        </p>
                        <p className="text-xs text-amber-700 font-medium mt-1">
                          ⚠ {item.reviewReason}
                        </p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <span className="inline-block px-2.5 py-1 rounded-lg bg-gray-100 text-gray-700 font-bold text-xs">
                          {item.unitsSold} sold
                        </span>
                        <p className="text-[11px] text-gray-400 mt-1">{formatCurrency(item.revenue)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
