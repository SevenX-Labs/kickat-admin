"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  AlertTriangle,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  IndianRupee,
  Layers,
  Package,
  Receipt,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  Users,
  X,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { AdminAnalyticsService } from "@/services/adminAnalyticsService";
import { AdminProductService } from "@/services/adminProductService";
import { AdminCategoryService } from "@/services/adminCategoryService";
import {
  CombinedAnalyticsState,
  AnalyticsGroupBy,
  TopProductItem,
} from "@/types/admin-analytics";
import { AdminProductItem } from "@/types/admin-product";
import { AdminCategoryItem } from "@/types/admin-category";

type Timeframe = "Daily" | "Weekly" | "Monthly";
type DateRangeOption = "all" | "30d" | "7d" | "90d" | "1y" | "custom";

const QUICK_RANGES: { id: Exclude<DateRangeOption, "custom">; label: string; fullLabel: string }[] = [
  { id: "all", label: "All Time", fullLabel: "All Time" },
  { id: "30d", label: "30D", fullLabel: "Last 30 Days" },
  { id: "7d", label: "7D", fullLabel: "Last 7 Days" },
  { id: "90d", label: "90D", fullLabel: "Last 90 Days" },
  { id: "1y", label: "1Y", fullLabel: "Last 12 Months" },
];

function toDateInputValue(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatShortDateLabel(dateStr: string): string {
  if (!dateStr) return "";
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

function formatFullINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(amount ?? 0);
}

export default function AnalyticsPage() {
  const [timeframe, setTimeframe] = useState<Timeframe>("Daily");
  const [chartMetric, setChartMetric] = useState<"revenue" | "orders">("revenue");
  const [dateRangeKey, setDateRangeKey] = useState<DateRangeOption>("all");
  const [customStartDate, setCustomStartDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return toDateInputValue(d);
  });
  const [customEndDate, setCustomEndDate] = useState<string>(() => toDateInputValue(new Date()));
  const [appliedStartDate, setAppliedStartDate] = useState<string>("");
  const [appliedEndDate, setAppliedEndDate] = useState<string>("");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const calendarRef = useRef<HTMLDivElement>(null);

  const [bottomTab, setBottomTab] = useState<"products" | "categories" | "customers">("products");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [analytics, setAnalytics] = useState<CombinedAnalyticsState>({
    sales: null,
    revenue: null,
    orders: null,
    customers: null,
    products: null,
  });

  const [catalogProducts, setCatalogProducts] = useState<AdminProductItem[]>([]);
  const [catalogCategories, setCatalogCategories] = useState<AdminCategoryItem[]>([]);

  const groupByParam = useMemo<AnalyticsGroupBy>(() => {
    switch (timeframe) {
      case "Daily":
        return "day";
      case "Weekly":
        return "week";
      case "Monthly":
        return "month";
    }
  }, [timeframe]);

  const dateRangeStrings = useMemo(() => {
    if (dateRangeKey === "custom" && appliedStartDate && appliedEndDate) {
      return {
        dateFrom: `${appliedStartDate}T00:00:00.000Z`,
        dateTo: `${appliedEndDate}T23:59:59.999Z`,
      };
    }

    const to = new Date();
    if (dateRangeKey === "all") {
      return {
        dateFrom: "2020-01-01T00:00:00.000Z",
        dateTo: to.toISOString(),
      };
    }

    const daysMap: Record<string, number> = {
      "7d": 7,
      "30d": 30,
      "90d": 90,
      "1y": 365,
    };
    const days = daysMap[dateRangeKey] || 30;
    const from = new Date(to.getTime() - days * 24 * 60 * 60 * 1000);
    return {
      dateFrom: from.toISOString(),
      dateTo: to.toISOString(),
    };
  }, [dateRangeKey, appliedStartDate, appliedEndDate]);

  const fetchAnalytics = useCallback(
    async (isSilent = false) => {
      if (!isSilent) setLoading(true);
      else setRefreshing(true);
      setError(null);

      try {
        const [analyticsData, productsRes, categoriesRes] = await Promise.allSettled([
          AdminAnalyticsService.getAllAnalytics(
            {
              dateFrom: dateRangeStrings.dateFrom,
              dateTo: dateRangeStrings.dateTo,
              groupBy: groupByParam,
            },
            {
              dateFrom: dateRangeStrings.dateFrom,
              dateTo: dateRangeStrings.dateTo,
              limit: 8,
            }
          ),
          AdminProductService.getProducts({ limit: 6 }),
          AdminCategoryService.getCategories(),
        ]);

        if (analyticsData.status === "fulfilled") {
          setAnalytics(analyticsData.value);
        }

        if (productsRes.status === "fulfilled" && productsRes.value?.data?.products) {
          setCatalogProducts(productsRes.value.data.products);
        }

        if (categoriesRes.status === "fulfilled" && categoriesRes.value?.data?.categories) {
          setCatalogCategories(categoriesRes.value.data.categories.slice(0, 6));
        }
      } catch (err: any) {
        const msg = err?.response?.data?.message || err?.message || "Failed to load live analytics.";
        setError(msg);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [dateRangeStrings, groupByParam]
  );

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (calendarRef.current && !calendarRef.current.contains(e.target as Node)) {
        setCalendarOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const handleApplyDateRange = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customStartDate || !customEndDate) return;
    let s = customStartDate;
    let t = customEndDate;
    if (s > t) {
      [s, t] = [t, s];
      setCustomStartDate(s);
      setCustomEndDate(t);
    }
    setAppliedStartDate(s);
    setAppliedEndDate(t);
    setDateRangeKey("custom");
    setCalendarOpen(false);
  };

  const applyPreset = (days: number) => {
    const endD = new Date();
    const startD = new Date();
    startD.setDate(endD.getDate() - days);
    const s = toDateInputValue(startD);
    const t = toDateInputValue(endD);
    setCustomStartDate(s);
    setCustomEndDate(t);
    setAppliedStartDate(s);
    setAppliedEndDate(t);
    setDateRangeKey("custom");
    setCalendarOpen(false);
  };

  const activeRangeLabel =
    dateRangeKey === "custom" && appliedStartDate && appliedEndDate
      ? `${formatShortDateLabel(appliedStartDate)} – ${formatShortDateLabel(appliedEndDate)}`
      : (QUICK_RANGES.find((r) => r.id === dateRangeKey) || QUICK_RANGES[0]).fullLabel;

  const activeShortLabel =
    dateRangeKey === "custom" && appliedStartDate && appliedEndDate
      ? `${formatShortDateLabel(appliedStartDate)}–${formatShortDateLabel(appliedEndDate)}`
      : (QUICK_RANGES.find((r) => r.id === dateRangeKey) || QUICK_RANGES[0]).label;

  // =========================================================================
  // REAL METRICS DERIVATION
  // =========================================================================
  const salesSummary = analytics.sales?.summary;
  const revenueSummary = analytics.revenue?.summary;
  const ordersSummary = analytics.orders?.summary;
  const customersSummary = analytics.customers?.summary;
  const productsSummary = analytics.products?.summary;

  const grossRevenue =
    revenueSummary?.grossRevenue ??
    salesSummary?.totalSalesAmount ??
    analytics.sales?.totalSales ??
    0;

  const growthRate = analytics.revenue?.periodComparison?.growthRatePercentage ?? 0;

  const aov =
    salesSummary?.averageOrderValue ??
    revenueSummary?.averageRevenuePerOrder ??
    analytics.sales?.averageOrderValue ??
    0;

  const totalUnitsSold = salesSummary?.totalUnitsSold ?? analytics.sales?.totalUnitsSold ?? 0;

  const totalOrders =
    ordersSummary?.totalOrders ??
    analytics.orders?.totalOrders ??
    salesSummary?.totalOrders ??
    0;

  const activeOrdersCount = salesSummary?.totalOrders ?? 0;
  const deliveredCount = ordersSummary?.deliveredCount ?? ordersSummary?.completedOrdersCount ?? 0;
  const shippedCount = ordersSummary?.shippedCount ?? 0;
  const cancelledCount = ordersSummary?.cancelledCount ?? 0;
  const returnedCount = ordersSummary?.returnedCount ?? revenueSummary?.returnRequestsCount ?? 0;
  const refundedAmount = revenueSummary?.refundedAmount ?? 0;

  const fulfillmentRate =
    ordersSummary?.fulfillmentRatePercentage ??
    (totalOrders > 0 ? Number((((deliveredCount + shippedCount) / totalOrders) * 100).toFixed(1)) : 0);
  const cancellationRate =
    ordersSummary?.cancellationRatePercentage ??
    (totalOrders > 0 ? Number(((cancelledCount / totalOrders) * 100).toFixed(1)) : 0);

  const repeatRate =
    customersSummary?.customerRetentionRatePercentage ??
    analytics.customers?.repeatCustomerRate ??
    0;
  const newCustomersCount =
    customersSummary?.newCustomersInPeriod ?? analytics.customers?.newCustomers ?? 0;
  const activeCustomersInPeriod = customersSummary?.activeCustomersInPeriod ?? 0;
  const totalCustomersInSystem = customersSummary?.totalCustomersInSystem ?? 0;

  // Inventory Health
  const inventoryHealth = useMemo(() => {
    const totalActive = productsSummary?.totalActiveProducts ?? catalogProducts.length;
    const lowStock = productsSummary?.lowStockCount ?? analytics.products?.inventoryHealth?.lowStockCount ?? 0;
    const outOfStock = productsSummary?.outOfStockCount ?? analytics.products?.inventoryHealth?.outOfStockCount ?? 0;
    return {
      totalActive,
      lowStockCount: lowStock,
      outOfStockCount: outOfStock,
      healthyCount: Math.max(0, totalActive - lowStock - outOfStock),
    };
  }, [productsSummary, analytics.products, catalogProducts]);

  // =========================================================================
  // CHART SERIES (ZERO FAKE PLACEHOLDER BARS)
  // =========================================================================
  const chartPoints = useMemo(() => {
    const rawList: Array<any> =
      analytics.sales?.chartData ||
      analytics.sales?.trends ||
      analytics.revenue?.chartData ||
      [];

    return rawList.map((item: any) => {
      const revenue = Number(item.salesAmount ?? item.sales ?? item.grossRevenue ?? item.gross ?? 0);
      const orders = Number(item.ordersCount ?? item.orders ?? 0);
      const units = Number(item.unitsSold ?? item.units ?? 0);
      return {
        date: item.date || item.label || "",
        label: item.label || (item.date ? item.date.slice(5) : "Day"),
        revenue,
        orders,
        units,
      };
    });
  }, [analytics.sales, analytics.revenue]);

  const maxChartVal = Math.max(
    1,
    ...chartPoints.map((p) => (chartMetric === "revenue" ? p.revenue : p.orders))
  );
  const hasChartData = chartPoints.some((p) =>
    chartMetric === "revenue" ? p.revenue > 0 : p.orders > 0
  );

  // Payment breakdown
  const paymentMix = useMemo(() => {
    const list =
      analytics.sales?.topSalesByPaymentMethod ||
      analytics.revenue?.revenueByPaymentMethod?.map((r) => ({
        paymentMethod: r.method,
        salesAmount: r.revenue,
        ordersCount: r.transactionsCount,
        percentage: r.percentage,
      })) ||
      [];
    return list.filter((p: any) => (p.ordersCount ?? 0) > 0 || (p.salesAmount ?? 0) > 0);
  }, [analytics.sales, analytics.revenue]);

  // Status Distribution
  const statusDistribution = analytics.orders?.statusDistribution ?? [];

  // Peak ordering hour
  const peakHour = useMemo(() => {
    const hourly = analytics.orders?.hourlyDistribution ?? [];
    if (hourly.length === 0) return null;
    const best = [...hourly].sort((a, b) => b.ordersCount - a.ordersCount)[0];
    return best && best.ordersCount > 0 ? best : null;
  }, [analytics.orders]);

  // Top lists
  const soldProductsList = useMemo<TopProductItem[]>(() => {
    const items = analytics.products?.topSellingProducts || analytics.products?.topProducts || [];
    return items.filter((p) => (p.unitsSold || 0) > 0 || (p.revenueGenerated || p.revenue || 0) > 0);
  }, [analytics.products]);

  const soldCategoriesList = useMemo(() => {
    const items = analytics.products?.topSellingCategories || [];
    return items.filter((c) => (c.unitsSold || 0) > 0 || (c.revenue || 0) > 0);
  }, [analytics.products]);

  const topCustomersList = analytics.customers?.topCustomersBySpend ?? [];

  // SVG dimensions
  const svgW = 540;
  const svgH = 165;
  const padX = 16;
  const padY = 16;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padY * 2;

  const svgPoints = chartPoints.map((pt, i) => {
    const val = chartMetric === "revenue" ? pt.revenue : pt.orders;
    const x = chartPoints.length > 1 ? padX + (i / (chartPoints.length - 1)) * plotW : svgW / 2;
    const y = padY + plotH - (val / maxChartVal) * plotH;
    return { x, y, val, pt };
  });

  const linePath =
    svgPoints.length > 1
      ? svgPoints.map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ")
      : "";
  const areaPath =
    svgPoints.length > 1
      ? `${linePath} L ${svgPoints[svgPoints.length - 1].x.toFixed(1)} ${(padY + plotH).toFixed(1)} L ${svgPoints[0].x.toFixed(1)} ${(padY + plotH).toFixed(1)} Z`
      : "";

  const handleExportReport = () => {
    const rows = [
      ["KickAt Admin Analytics Report"],
      ["Generated At", new Date().toLocaleString("en-IN")],
      ["Date Range", activeRangeLabel],
      ["Granularity", timeframe],
      [""],
      ["Metric", "Value"],
      ["Gross Revenue (INR)", grossRevenue.toFixed(2)],
      ["Total Orders", totalOrders],
      ["Active (Non-Cancelled) Orders", activeOrdersCount],
      ["Delivered Orders", deliveredCount],
      ["Cancelled Orders", cancelledCount],
      ["Units Sold", totalUnitsSold],
      ["Average Order Value (INR)", aov.toFixed(2)],
      ["Fulfillment Rate (%)", fulfillmentRate.toFixed(1)],
      ["Cancellation Rate (%)", cancellationRate.toFixed(1)],
      ["Repeat Customer Rate (%)", repeatRate.toFixed(1)],
      ["New Customers", newCustomersCount],
      ["Total Customers", totalCustomersInSystem],
      ["Active Products", inventoryHealth.totalActive],
      ["Low Stock Products", inventoryHealth.lowStockCount],
      ["Out of Stock Products", inventoryHealth.outOfStockCount],
    ];

    const csvContent =
      "data:text/csv;charset=utf-8," +
      rows.map((e) => e.map((c) => `"${c}"`).join(",")).join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `kickat_analytics_${dateRangeKey}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4 pb-10 w-full min-w-0">
      {/* =========================================================
          1. COMMAND HEADER WITH FILTERS & CALENDAR DATE RANGE
          ========================================================= */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white/95 px-5 py-3.5 rounded-2xl border border-[#E8DFC0]/70 shadow-[0_2px_10px_rgba(0,0,0,0.03)] relative z-30">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-fraunces text-lg sm:text-xl font-bold text-[#2A241E] tracking-tight">
              Analytics &amp; Insights
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-[#F5EFE9] text-[#EA580C] border border-[#E8DFC0]/80">
              {activeRangeLabel}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time sales, order lifecycle, customer retention &amp; product performance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Quick Period Switcher */}
          <div className="inline-flex items-center bg-[#F5EFE9] p-1 rounded-xl border border-[#E8DFC0]/60">
            {QUICK_RANGES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setCalendarOpen(false);
                  setDateRangeKey(r.id);
                }}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  dateRangeKey === r.id
                    ? "bg-white text-[#EA580C] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          {/* Calendar Date Range Picker */}
          <div className="relative" ref={calendarRef}>
            <button
              type="button"
              onClick={() => setCalendarOpen((prev) => !prev)}
              className={`clay-button inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold transition cursor-pointer ${
                dateRangeKey === "custom"
                  ? "border-orange-400 bg-orange-50 text-[#EA580C]"
                  : "text-slate-700 hover:text-orange-600"
              }`}
              title="Select custom From–To date range"
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>{dateRangeKey === "custom" ? activeShortLabel : "Date Range"}</span>
            </button>

            {calendarOpen && (
              <div className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl bg-white border border-[#E8DFC0] shadow-2xl p-4 z-50 space-y-3.5 animate-fade-in">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-[#EA580C]" />
                    <span className="font-fraunces text-sm font-bold text-[#2A241E]">
                      Custom Date Range
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCalendarOpen(false)}
                    className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: "Last 14D", days: 14 },
                    { label: "Last 60D", days: 60 },
                    { label: "Last 180D", days: 180 },
                  ].map((preset) => (
                    <button
                      key={preset.days}
                      type="button"
                      onClick={() => applyPreset(preset.days)}
                      className="px-2.5 py-1 rounded-lg bg-[#FAF7F3] border border-[#E8DFC0]/80 text-[11px] font-bold text-slate-700 hover:border-orange-300 hover:text-[#EA580C] cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleApplyDateRange} className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="block text-[10.5px] font-bold uppercase text-slate-500">
                        From Date
                      </label>
                      <input
                        type="date"
                        value={customStartDate}
                        max={customEndDate || toDateInputValue(new Date())}
                        onChange={(e) => setCustomStartDate(e.target.value)}
                        required
                        className="w-full rounded-xl bg-slate-50 border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-orange-400"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[10.5px] font-bold uppercase text-slate-500">
                        To Date
                      </label>
                      <input
                        type="date"
                        value={customEndDate}
                        min={customStartDate}
                        max={toDateInputValue(new Date())}
                        onChange={(e) => setCustomEndDate(e.target.value)}
                        required
                        className="w-full rounded-xl bg-slate-50 border border-slate-200 px-2.5 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-orange-400"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setCalendarOpen(false);
                        setDateRangeKey("all");
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Reset to All
                    </button>
                    <button
                      type="submit"
                      className="clay-btn-orange px-4 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      Apply Range
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleExportReport}
            className="clay-button inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 hover:text-orange-600 transition cursor-pointer"
            title="Download analytics CSV"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Export</span>
          </button>

          <button
            type="button"
            onClick={() => fetchAnalytics(true)}
            disabled={refreshing}
            className="clay-button inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 hover:text-orange-600 transition cursor-pointer disabled:opacity-50"
            title="Refresh live analytics"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
            <span className="font-semibold">{error}</span>
          </div>
          <button
            onClick={() => fetchAnalytics()}
            className="underline font-bold text-rose-900 hover:text-orange-600 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* =========================================================
          2. 8 DISTINCT ANALYTICS KPI CARDS (2 ROWS × 4 COLS)
          ========================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 w-full min-w-0">
        {/* Card 1: Gross Revenue */}
        <div className="clay-card p-5 flex items-center justify-between gap-4 min-w-0">
          <div className="min-w-0 space-y-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block truncate">
              Gross Revenue
            </span>
            <div className="font-fraunces text-2xl sm:text-[26px] font-bold text-[#2A241E] truncate">
              {loading ? (
                <span className="animate-pulse bg-slate-200 h-7 w-24 rounded inline-block" />
              ) : (
                `₹${formatFullINR(grossRevenue)}`
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[11px]">
              {dateRangeKey !== "all" ? (
                <>
                  <span
                    className={`inline-flex items-center gap-0.5 font-bold px-1.5 py-0.5 rounded-md ${
                      growthRate >= 0 ? "text-[#20BF6B] bg-[#20BF6B]/10" : "text-rose-600 bg-rose-50"
                    }`}
                  >
                    {growthRate >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                    {growthRate >= 0 ? "+" : ""}
                    {growthRate}%
                  </span>
                  <span className="text-slate-400">vs prev period</span>
                </>
              ) : (
                <span className="text-slate-500 font-medium">
                  Non-cancelled store sales
                </span>
              )}
            </div>
          </div>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FF8C38] to-[#EA580C] text-white shadow-[0_6px_16px_rgba(249,115,22,0.28)]">
            <IndianRupee className="h-5 w-5 stroke-[2.4]" />
          </div>
        </div>

        {/* Card 2: Total Orders */}
        <div className="clay-card p-5 flex items-center justify-between gap-4 min-w-0">
          <div className="min-w-0 space-y-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block truncate">
              Total Orders
            </span>
            <div className="font-fraunces text-2xl sm:text-[26px] font-bold text-[#2A241E]">
              {loading ? (
                <span className="animate-pulse bg-slate-200 h-7 w-16 rounded inline-block" />
              ) : (
                totalOrders.toLocaleString("en-IN")
              )}
            </div>
            <p className="text-[11px] text-slate-500 font-medium truncate">
              {activeOrdersCount} active • {cancelledCount} cancelled
            </p>
          </div>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FF8C38] to-[#EA580C] text-white shadow-[0_6px_16px_rgba(249,115,22,0.28)]">
            <ShoppingBag className="h-5 w-5 stroke-[2.3]" />
          </div>
        </div>

        {/* Card 3: Avg Order Value */}
        <div className="clay-card p-5 flex items-center justify-between gap-4 min-w-0">
          <div className="min-w-0 space-y-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block truncate">
              Avg Order Value
            </span>
            <div className="font-fraunces text-2xl sm:text-[26px] font-bold text-[#2A241E] truncate">
              {loading ? (
                <span className="animate-pulse bg-slate-200 h-7 w-20 rounded inline-block" />
              ) : (
                `₹${formatFullINR(aov)}`
              )}
            </div>
            <p className="text-[11px] text-slate-500 font-medium truncate">
              {totalUnitsSold.toLocaleString("en-IN")} total unit(s) sold
            </p>
          </div>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#334155] to-[#0F172A] text-white shadow-[0_6px_16px_rgba(30,41,59,0.24)]">
            <Receipt className="h-5 w-5 stroke-[2.2]" />
          </div>
        </div>

        {/* Card 4: Customers & Retention */}
        <div className="clay-card p-5 flex items-center justify-between gap-4 min-w-0">
          <div className="min-w-0 space-y-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block truncate">
              Customer Retention
            </span>
            <div className="font-fraunces text-2xl sm:text-[26px] font-bold text-[#2A241E]">
              {loading ? (
                <span className="animate-pulse bg-slate-200 h-7 w-16 rounded inline-block" />
              ) : (
                `${repeatRate.toFixed(1)}%`
              )}
            </div>
            <p className="text-[11px] text-slate-500 font-medium truncate">
              +{newCustomersCount} new • {totalCustomersInSystem} total users
            </p>
          </div>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FF8C38] to-[#EA580C] text-white shadow-[0_6px_16px_rgba(249,115,22,0.28)]">
            <Users className="h-5 w-5 stroke-[2.3]" />
          </div>
        </div>
      </div>

      {/* Row 2: 4 Operational Analytics KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 w-full min-w-0">
        {/* Card 5: Fulfillment Rate */}
        <div className="clay-card p-4 sm:p-5 flex items-center justify-between gap-3 min-w-0">
          <div className="min-w-0 space-y-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block truncate">
              Fulfillment Rate
            </span>
            <div className="font-fraunces text-xl sm:text-2xl font-bold text-emerald-700">
              {fulfillmentRate.toFixed(1)}%
            </div>
            <p className="text-[11px] text-slate-500 font-medium truncate">
              {deliveredCount} delivered • {shippedCount} in transit
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/60">
            <CheckCircle2 className="h-4 w-4 stroke-[2.2]" />
          </div>
        </div>

        {/* Card 6: Cancellation Rate */}
        <div className="clay-card p-4 sm:p-5 flex items-center justify-between gap-3 min-w-0">
          <div className="min-w-0 space-y-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block truncate">
              Cancellation Rate
            </span>
            <div className="font-fraunces text-xl sm:text-2xl font-bold text-rose-700">
              {cancellationRate.toFixed(1)}%
            </div>
            <p className="text-[11px] text-slate-500 font-medium truncate">
              {cancelledCount} cancelled in {activeShortLabel}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-200/60">
            <XCircle className="h-4 w-4 stroke-[2.2]" />
          </div>
        </div>

        {/* Card 7: Returns & Refunded Value */}
        <div className="clay-card p-4 sm:p-5 flex items-center justify-between gap-3 min-w-0">
          <div className="min-w-0 space-y-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block truncate">
              Returns &amp; Cancelled Value
            </span>
            <div className="font-fraunces text-xl sm:text-2xl font-bold text-purple-700 truncate">
              ₹{formatFullINR(refundedAmount)}
            </div>
            <p className="text-[11px] text-slate-500 font-medium truncate">
              {returnedCount} return(s) • {activeCustomersInPeriod} active buyer(s)
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600 border border-purple-200/60">
            <RotateCcw className="h-4 w-4 stroke-[2.2]" />
          </div>
        </div>

        {/* Card 8: Inventory Health */}
        <Link
          href="/admin/dashboard/products"
          className="clay-card p-4 sm:p-5 flex items-center justify-between gap-3 hover:border-orange-300/70 transition min-w-0"
        >
          <div className="min-w-0 space-y-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block truncate">
              Catalog Inventory
            </span>
            <div className="font-fraunces text-xl sm:text-2xl font-bold text-[#2A241E]">
              {inventoryHealth.totalActive} SKUs
            </div>
            <p className="text-[11px] text-slate-500 font-medium truncate">
              {inventoryHealth.outOfStockCount} out • {inventoryHealth.lowStockCount} low stock
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#EA580C] border border-orange-200/60">
            <Package className="h-4 w-4 stroke-[2.2]" />
          </div>
        </Link>
      </div>

      {/* =========================================================
          3. REVENUE TRAJECTORY CHART + LIFECYCLE DISTRIBUTION (8 + 4)
          ========================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 w-full min-w-0">
        {/* LEFT (8 Cols): Revenue & Orders Trajectory */}
        <div className="clay-card p-5 lg:col-span-8 flex flex-col justify-between gap-4 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#EA580C]" />
                <h2 className="font-fraunces text-base sm:text-lg font-bold text-[#2A241E]">
                  Revenue &amp; Sales Trajectory
                </h2>
              </div>
              <p className="text-xs text-slate-400 font-medium">
                {activeRangeLabel} • Grouped {timeframe.toLowerCase()}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="inline-flex bg-[#F5EFE9] p-1 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setChartMetric("revenue")}
                  className={`px-2.5 py-1 rounded-lg cursor-pointer transition ${
                    chartMetric === "revenue" ? "bg-white text-[#EA580C] shadow-xs" : "text-slate-500"
                  }`}
                >
                  Revenue
                </button>
                <button
                  type="button"
                  onClick={() => setChartMetric("orders")}
                  className={`px-2.5 py-1 rounded-lg cursor-pointer transition ${
                    chartMetric === "orders" ? "bg-white text-[#EA580C] shadow-xs" : "text-slate-500"
                  }`}
                >
                  Orders
                </button>
              </div>

              <div className="inline-flex bg-[#F5EFE9] p-1 rounded-xl text-xs font-bold">
                {(["Daily", "Weekly", "Monthly"] as Timeframe[]).map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setTimeframe(tf)}
                    className={`px-2.5 py-1 rounded-lg cursor-pointer transition ${
                      timeframe === tf ? "bg-white text-[#EA580C] shadow-xs" : "text-slate-500"
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Chart Body */}
          {svgPoints.length > 0 && hasChartData ? (
            <div className="relative">
              {svgPoints.length === 1 ? (
                /* Single data-point clean bar + summary */
                <div className="h-44 flex items-end justify-center gap-6 px-4 pb-2 border-b border-slate-100">
                  <div className="flex flex-col items-center gap-2">
                    <span className="text-xs font-extrabold text-[#EA580C]">
                      {chartMetric === "revenue"
                        ? `₹${formatFullINR(svgPoints[0].pt.revenue)}`
                        : `${svgPoints[0].pt.orders} order(s)`}
                    </span>
                    <div className="w-16 h-28 rounded-t-xl bg-gradient-to-t from-[#EA580C] to-[#FB923C] shadow-md" />
                    <span className="text-[11px] font-bold text-slate-500">{svgPoints[0].pt.label}</span>
                  </div>
                </div>
              ) : (
                <>
                  <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-44 overflow-visible">
                    <defs>
                      <linearGradient id="analyticsAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#F97316" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#F97316" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>

                    {[0.25, 0.5, 0.75, 1].map((g) => {
                      const gy = padY + plotH * (1 - g);
                      return (
                        <line
                          key={g}
                          x1={padX}
                          y1={gy}
                          x2={svgW - padX}
                          y2={gy}
                          stroke="#E2E8F0"
                          strokeDasharray="3 3"
                          strokeWidth="1"
                        />
                      );
                    })}

                    <path d={areaPath} fill="url(#analyticsAreaGrad)" />
                    <path
                      d={linePath}
                      fill="none"
                      stroke="#EA580C"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {svgPoints.map((p, idx) => {
                      const active = hoveredIdx === idx;
                      return (
                        <g
                          key={p.pt.date || idx}
                          onMouseEnter={() => setHoveredIdx(idx)}
                          onMouseLeave={() => setHoveredIdx(null)}
                          className="cursor-pointer"
                        >
                          <circle cx={p.x} cy={p.y} r="12" fill="transparent" />
                          <circle
                            cx={p.x}
                            cy={p.y}
                            r={active ? "5" : "3.5"}
                            fill={active ? "#EA580C" : "#FFFFFF"}
                            stroke="#EA580C"
                            strokeWidth="2"
                          />
                        </g>
                      );
                    })}
                  </svg>

                  {hoveredIdx !== null && svgPoints[hoveredIdx] && (
                    <div className="absolute top-1 right-2 rounded-xl bg-[#2A241E] text-white px-3 py-1.5 text-xs font-semibold shadow-lg pointer-events-none">
                      <span className="text-orange-300 font-bold">{svgPoints[hoveredIdx].pt.label}:</span>{" "}
                      ₹{formatFullINR(svgPoints[hoveredIdx].pt.revenue)} ({svgPoints[hoveredIdx].pt.orders} orders •{" "}
                      {svgPoints[hoveredIdx].pt.units} units)
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold px-2 pt-1">
                    <span>{chartPoints[0]?.label}</span>
                    <span>{chartPoints[Math.floor(chartPoints.length / 2)]?.label}</span>
                    <span>{chartPoints[chartPoints.length - 1]?.label}</span>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="h-44 rounded-2xl bg-[#FAF7F3] border border-[#E8DFC0]/60 flex flex-col items-center justify-center text-center p-4 gap-2">
              <p className="text-xs font-bold text-slate-700">
                No active sales recorded in {activeRangeLabel}
              </p>
              {dateRangeKey !== "all" && (
                <button
                  type="button"
                  onClick={() => setDateRangeKey("all")}
                  className="px-3.5 py-1.5 rounded-xl bg-white border border-orange-200 text-xs font-bold text-[#EA580C] hover:bg-orange-50 cursor-pointer"
                >
                  View All-Time Analytics
                </button>
              )}
            </div>
          )}

          {/* Payment Method Share Footer */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3 flex-wrap text-xs">
            <span className="font-bold text-slate-500 flex items-center gap-1.5">
              <CreditCard className="h-4 w-4 text-slate-400" /> Payment Share ({activeShortLabel})
            </span>
            {paymentMix.length > 0 ? (
              <div className="flex items-center gap-2 flex-wrap">
                {paymentMix.map((pm: any) => (
                  <span
                    key={pm.paymentMethod}
                    className="px-2.5 py-1 rounded-lg bg-[#FAF7F3] border border-[#E8DFC0]/60 font-bold text-slate-700 text-[11px]"
                  >
                    {pm.paymentMethod}: ₹{formatFullINR(pm.salesAmount)} ({pm.percentage}%)
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-slate-400">No active sales in {activeShortLabel}</span>
            )}
          </div>
        </div>

        {/* RIGHT (4 Cols): Order Status Distribution & Customer Segmentation */}
        <div className="clay-card p-5 lg:col-span-4 flex flex-col justify-between gap-4 min-w-0">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-fraunces text-base font-bold text-[#2A241E]">
                  Order Status Distribution
                </h2>
                <p className="text-[11px] text-slate-400 font-medium">
                  {activeRangeLabel}
                </p>
              </div>
              <span className="text-xs font-bold text-slate-500">{totalOrders} orders</span>
            </div>

            {statusDistribution.length > 0 ? (
              <div className="space-y-2.5 text-xs">
                {statusDistribution.map((st) => (
                  <div key={st.status} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700">
                        {st.status.replace(/_/g, " ")}
                      </span>
                      <span className="font-extrabold text-[#2A241E]">
                        {st.count} <span className="text-slate-400 font-medium">({st.percentage}%)</span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          st.status === "DELIVERED"
                            ? "bg-emerald-500"
                            : st.status === "CANCELLED"
                            ? "bg-rose-400"
                            : st.status.includes("RETURN")
                            ? "bg-purple-500"
                            : "bg-[#EA580C]"
                        }`}
                        style={{ width: `${st.count > 0 ? Math.max(4, st.percentage) : 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 py-4 text-center">
                No orders in {activeRangeLabel}.
              </p>
            )}
          </div>

          {/* Customer Segmentation + Peak Ordering Hour */}
          <div className="pt-3 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700">Buyer Segmentation</span>
              {peakHour && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#EA580C]">
                  <Clock className="h-3 w-3" /> Peak: {peakHour.hour} ({peakHour.ordersCount})
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="clay-inset p-2 rounded-xl">
                <div className="text-sm font-black text-[#2A241E]">
                  {analytics.customers?.segmentation?.newCustomers ?? newCustomersCount}
                </div>
                <div className="text-[10px] font-bold text-slate-500">New</div>
              </div>
              <div className="clay-inset p-2 rounded-xl">
                <div className="text-sm font-black text-[#2A241E]">
                  {analytics.customers?.segmentation?.oneTimeCustomers ?? 0}
                </div>
                <div className="text-[10px] font-bold text-slate-500">One-Time</div>
              </div>
              <div className="clay-inset p-2 rounded-xl">
                <div className="text-sm font-black text-emerald-700">
                  {analytics.customers?.segmentation?.repeatCustomers ?? 0}
                </div>
                <div className="text-[10px] font-bold text-slate-500">Repeat</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================
          4. FULL-WIDTH PERFORMANCE BREAKDOWN (PRODUCTS | CATEGORIES | CUSTOMERS)
          ========================================================= */}
      <div className="clay-card p-5 w-full min-w-0 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#EA580C]" />
            <div>
              <h2 className="font-fraunces text-base sm:text-lg font-bold text-[#2A241E]">
                Performance Breakdown
              </h2>
              <p className="text-xs text-slate-400 font-medium">
                {activeRangeLabel} — top products, categories &amp; buyers
              </p>
            </div>
          </div>

          <div className="inline-flex bg-[#F5EFE9] p-1 rounded-xl text-xs font-bold self-start sm:self-auto">
            {(
              [
                { id: "products", label: "Top Products" },
                { id: "categories", label: "Categories" },
                { id: "customers", label: "Top Customers" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setBottomTab(t.id)}
                className={`px-3 py-1.5 rounded-lg cursor-pointer transition ${
                  bottomTab === t.id ? "bg-white text-[#EA580C] shadow-xs" : "text-slate-600"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* TAB 1: TOP PRODUCTS */}
        {bottomTab === "products" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {soldProductsList.length > 0 ? (
              soldProductsList.map((prod, idx) => (
                <div
                  key={prod.id || idx}
                  className="clay-inset p-3.5 rounded-xl flex items-center justify-between gap-3 min-w-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#FF8C38] to-[#EA580C] text-white font-bold text-xs flex items-center justify-center shrink-0">
                      #{idx + 1}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-800 truncate">{prod.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {prod.unitsSold || 0} units sold • {prod.categoryName || "Catalog"}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-black text-[#2A241E]">
                      ₹{formatFullINR(prod.revenueGenerated || prod.revenue || 0)}
                    </div>
                    <div className="text-[10.5px] font-bold text-slate-500">
                      {prod.currentStock ?? 0} in stock
                    </div>
                  </div>
                </div>
              ))
            ) : catalogProducts.length > 0 ? (
              catalogProducts.map((prod, idx) => (
                <div
                  key={prod.id || idx}
                  className="clay-inset p-3.5 rounded-xl flex items-center justify-between gap-3 min-w-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-xl bg-slate-700 text-white font-bold text-xs flex items-center justify-center shrink-0">
                      #{idx + 1}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-800 truncate">{prod.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {prod.category?.name || "Catalog"} • 0 sold in {activeShortLabel}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-black text-[#2A241E]">
                      ₹{formatFullINR(Number(prod.price || 0))}
                    </div>
                    <div className={`text-[10.5px] font-bold ${prod.stock > 0 ? "text-emerald-600" : "text-rose-600"}`}>
                      {prod.stock > 0 ? `${prod.stock} in stock` : "Out of stock"}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="col-span-full py-8 text-center text-xs text-slate-400">
                No products found.
              </div>
            )}
          </div>
        )}

        {/* TAB 2: CATEGORIES */}
        {bottomTab === "categories" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {soldCategoriesList.length > 0 ? (
              soldCategoriesList.map((cat, idx) => (
                <div
                  key={cat.id || idx}
                  className="clay-inset p-3.5 rounded-xl flex items-center justify-between gap-3 min-w-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#FF8C38] to-[#EA580C] text-white font-bold text-xs flex items-center justify-center shrink-0">
                      #{idx + 1}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-800 truncate">{cat.name}</p>
                      <p className="text-[11px] text-slate-500">{cat.unitsSold} units sold</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-black text-[#2A241E]">
                      ₹{formatFullINR(cat.revenue || 0)}
                    </div>
                    <div className="text-[10.5px] font-bold text-emerald-600">
                      {cat.percentage}% share
                    </div>
                  </div>
                </div>
              ))
            ) : catalogCategories.length > 0 ? (
              catalogCategories.map((cat, idx) => (
                <div
                  key={cat.id || idx}
                  className="clay-inset p-3.5 rounded-xl flex items-center justify-between gap-3 min-w-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-xl bg-slate-700 text-white font-bold text-xs flex items-center justify-center shrink-0">
                      #{idx + 1}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-800 truncate">{cat.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {cat.productsCount ?? 0} product(s) • 0 sold in {activeShortLabel}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10.5px] font-bold text-emerald-600 shrink-0">Active</span>
                </div>
              ))
            ) : (
              <div className="col-span-full py-8 text-center text-xs text-slate-400">
                No categories found.
              </div>
            )}
          </div>
        )}

        {/* TAB 3: TOP CUSTOMERS */}
        {bottomTab === "customers" && (
          <div className="overflow-x-auto">
            {topCustomersList.length > 0 ? (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-bold uppercase text-slate-400">
                    <th className="py-2.5 pr-4">Customer</th>
                    <th className="py-2.5 px-4">Email</th>
                    <th className="py-2.5 px-4">Orders</th>
                    <th className="py-2.5 px-4">Last Order</th>
                    <th className="py-2.5 pl-4 text-right">Total Spend</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {topCustomersList.map((cust) => (
                    <tr key={cust.id} className="hover:bg-[#FAF7F3] transition">
                      <td className="py-3 pr-4 font-bold text-[#2A241E]">{cust.name}</td>
                      <td className="py-3 px-4 text-slate-500">{cust.email || "—"}</td>
                      <td className="py-3 px-4 font-bold text-slate-700">{cust.ordersCount}</td>
                      <td className="py-3 px-4 text-slate-500">
                        {cust.lastOrderDate
                          ? new Date(cust.lastOrderDate).toLocaleDateString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })
                          : "—"}
                      </td>
                      <td className="py-3 pl-4 text-right font-black text-[#2A241E]">
                        ₹{formatFullINR(cust.totalSpent)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="py-8 text-center text-xs text-slate-400">
                No active customer orders in {activeRangeLabel}.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
