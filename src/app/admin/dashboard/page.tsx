"use client";

import {
  ArrowRight,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  CreditCard,
  IndianRupee,
  AlertTriangle,
  Package,
  Plus,
  Receipt,
  RotateCcw,
  ShoppingBag,
  Sliders,
  Target,
  TrendingDown,
  TrendingUp,
  Users,
  X,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useState, useEffect, useCallback, useRef } from "react";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import FailedRefundsBanner from "@/components/orders/FailedRefundsBanner";
import AdminDashboardService from "@/services/adminDashboardService";
import {
  DashboardPeriod,
  OrderStatus,
  SalesTargetsData,
  UnifiedDashboardData,
} from "@/types/admin-dashboard";

const QUICK_PERIODS: { id: DashboardPeriod; label: string; fullLabel: string }[] = [
  { id: "all", label: "All Time", fullLabel: "All Time" },
  { id: "30d", label: "30D", fullLabel: "Last 30 Days" },
  { id: "7d", label: "7D", fullLabel: "Last 7 Days" },
  { id: "this_month", label: "Month", fullLabel: "This Month" },
  { id: "today", label: "Today", fullLabel: "Today" },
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

function formatCompactINR(amount: number): string {
  if (!amount || isNaN(amount)) return "0";
  if (amount >= 10000000) return `${(amount / 10000000).toFixed(2)}Cr`;
  if (amount >= 100000) return `${(amount / 100000).toFixed(2)}L`;
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(amount);
}

function formatFullINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(amount ?? 0);
}

function getStatusBadgeStyle(status: OrderStatus): { label: string; className: string } {
  switch (status) {
    case "DELIVERED":
      return { label: "Delivered", className: "bg-emerald-50 text-emerald-700 border-emerald-200/70" };
    case "SHIPPED":
      return { label: "Shipped", className: "bg-indigo-50 text-indigo-700 border-indigo-200/70" };
    case "OUT_FOR_DELIVERY":
      return { label: "Out for Delivery", className: "bg-orange-50 text-orange-800 border-orange-200/70" };
    case "PACKED":
      return { label: "Packed", className: "bg-amber-50 text-amber-800 border-amber-200/70" };
    case "PROCESSING":
      return { label: "Processing", className: "bg-amber-50 text-amber-800 border-amber-200/70" };
    case "PLACED":
    case "PENDING":
      return { label: status === "PLACED" ? "Placed" : "Pending", className: "bg-orange-50 text-orange-700 border-orange-200/70" };
    case "CANCELLED":
      return { label: "Cancelled", className: "bg-rose-50 text-rose-700 border-rose-200/70" };
    case "RETURN_INITIATED":
    case "RETURNED":
    case "RTO_INITIATED":
    case "RTO_IN_TRANSIT":
    case "RTO_DELIVERED":
      return {
        label: status.replace(/_/g, " "),
        className: "bg-purple-50 text-purple-700 border-purple-200/70",
      };
    default:
      return { label: status, className: "bg-slate-50 text-slate-700 border-slate-200/70" };
  }
}

export default function DashboardPage() {
  const [period, setPeriod] = useState<DashboardPeriod>("all");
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

  const [data, setData] = useState<UnifiedDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hoveredPointIdx, setHoveredPointIdx] = useState<number | null>(null);
  const [chartMetric, setChartMetric] = useState<"revenue" | "orders">("revenue");

  // Sales Target Settings Modal
  const [isTargetModalOpen, setIsTargetModalOpen] = useState(false);
  const [targetRevenueInput, setTargetRevenueInput] = useState<number>(2000000);
  const [targetOrdersInput, setTargetOrdersInput] = useState<number>(500);
  const [isSavingTargets, setIsSavingTargets] = useState(false);
  const [targetSaveSuccess, setTargetSaveSuccess] = useState(false);

  const fetchDashboardData = useCallback(
    async (
      selectedPeriod: DashboardPeriod,
      start?: string,
      end?: string,
      showLoader = true
    ) => {
      if (showLoader) setIsLoading(true);
      setError(null);

      try {
        const res = await AdminDashboardService.getUnifiedDashboard({
          period: selectedPeriod,
          ...(selectedPeriod === "custom" && start && end
            ? { startDate: start, endDate: end }
            : {}),
          recentOrdersLimit: 10,
          topCategoriesLimit: 4,
          lowStockThreshold: 10,
        });

        if (res.data) {
          setData(res.data);
          if (res.data.salesTargets) {
            setTargetRevenueInput(res.data.salesTargets.monthlyRevenueTarget);
            setTargetOrdersInput(res.data.salesTargets.monthlyOrdersTarget);
          }
        }
      } catch (err: unknown) {
        const msg = AdminDashboardService.extractErrorMessage(
          err,
          "Failed to load dashboard metrics. Please check network connection."
        );
        setError(msg);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    if (period === "custom" && (!appliedStartDate || !appliedEndDate)) {
      return;
    }
    fetchDashboardData(period, appliedStartDate, appliedEndDate, true);
  }, [fetchDashboardData, period, appliedStartDate, appliedEndDate]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (calendarRef.current && !calendarRef.current.contains(e.target as Node)) {
        setCalendarOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const handleManualRefresh = () => {
    setIsRefreshing(true);
    fetchDashboardData(period, appliedStartDate, appliedEndDate, false);
  };

  const handleSelectQuickPeriod = (p: DashboardPeriod) => {
    setCalendarOpen(false);
    setPeriod(p);
  };

  const handleApplyDateRange = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customStartDate || !customEndDate) return;
    let start = customStartDate;
    let end = customEndDate;
    if (start > end) {
      [start, end] = [end, start];
      setCustomStartDate(start);
      setCustomEndDate(end);
    }
    setAppliedStartDate(start);
    setAppliedEndDate(end);
    setPeriod("custom");
    setCalendarOpen(false);
  };

  const applyDatePresetDays = (days: number) => {
    const endD = new Date();
    const startD = new Date();
    startD.setDate(endD.getDate() - days);
    const startStr = toDateInputValue(startD);
    const endStr = toDateInputValue(endD);
    setCustomStartDate(startStr);
    setCustomEndDate(endStr);
    setAppliedStartDate(startStr);
    setAppliedEndDate(endStr);
    setPeriod("custom");
    setCalendarOpen(false);
  };

  const handleOpenTargetModal = () => {
    if (data?.salesTargets) {
      setTargetRevenueInput(data.salesTargets.monthlyRevenueTarget);
      setTargetOrdersInput(data.salesTargets.monthlyOrdersTarget);
    }
    setTargetSaveSuccess(false);
    setIsTargetModalOpen(true);
  };

  const handleSaveTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingTargets(true);
    try {
      const res = await AdminDashboardService.updateSalesTargets({
        monthlyRevenueTarget: Number(targetRevenueInput) || 2000000,
        monthlyOrdersTarget: Number(targetOrdersInput) || 500,
      });

      if (res.data) {
        setData((prev) => (prev ? { ...prev, salesTargets: res.data } : prev));
      }

      setTargetSaveSuccess(true);
      setTimeout(() => {
        setIsTargetModalOpen(false);
        setTargetSaveSuccess(false);
      }, 900);
    } catch (err) {
      console.error("Failed to update sales targets:", err);
    } finally {
      setIsSavingTargets(false);
    }
  };

  if (isLoading && !data) {
    return <DashboardSkeleton />;
  }

  const summary = data?.summary;
  const growth = summary?.periodMetrics?.growth;
  const periodRevenue = summary?.periodMetrics?.revenue ?? summary?.totalRevenue ?? 0;
  const periodOrders = summary?.periodMetrics?.orders ?? summary?.totalOrders ?? 0;
  const periodCustomers =
    period === "all"
      ? summary?.totalCustomers ?? 0
      : summary?.periodMetrics?.newCustomers ?? 0;
  const allTimeRevenue = summary?.totalRevenue ?? 0;
  const allTimeOrders = summary?.totalOrders ?? 0;

  const activeFilterLabel =
    period === "custom" && appliedStartDate && appliedEndDate
      ? `${formatShortDateLabel(appliedStartDate)} – ${formatShortDateLabel(appliedEndDate)}`
      : (QUICK_PERIODS.find((p) => p.id === period) || QUICK_PERIODS[0]).fullLabel;

  const activeShortLabel =
    period === "custom" && appliedStartDate && appliedEndDate
      ? `${formatShortDateLabel(appliedStartDate)}–${formatShortDateLabel(appliedEndDate)}`
      : (QUICK_PERIODS.find((p) => p.id === period) || QUICK_PERIODS[0]).label;

  // Sales chart points
  const rawChartData = data?.salesChart?.chartData ?? [];
  const chartData = period === "all" ? rawChartData.slice(-24) : rawChartData.slice(-14);
  const chartSummary = data?.salesChart?.summary;
  const values = chartData.map((d) => (chartMetric === "revenue" ? d.revenue : d.ordersCount));
  const maxVal = Math.max(1, ...values);
  const hasChartData = values.some((v) => v > 0);
  const totalItemsSold = chartSummary?.totalItems ?? 0;

  // Build SVG polyline & area coordinates
  const svgW = 540;
  const svgH = 160;
  const padX = 16;
  const padY = 16;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padY * 2;
  const points = chartData.map((pt, i) => {
    const val = chartMetric === "revenue" ? pt.revenue : pt.ordersCount;
    const x = chartData.length > 1 ? padX + (i / (chartData.length - 1)) * plotW : svgW / 2;
    const y = padY + plotH - (val / maxVal) * plotH;
    return { x, y, val, pt };
  });
  const linePath =
    points.length > 1
      ? points.map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ")
      : "";
  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padY + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padY + plotH).toFixed(1)} Z`
      : "";

  // Filtered Order Status counts (directly synced with active period / custom date range!)
  const statusMap = new Map<string, { count: number; revenue: number }>();
  for (const item of data?.orderStatusSummary?.breakdown ?? []) {
    statusMap.set(item.status, { count: item.count, revenue: item.revenue });
  }
  const getCount = (s: string) => statusMap.get(s)?.count ?? 0;
  const getRev = (s: string) => statusMap.get(s)?.revenue ?? 0;

  const toProcessCount = getCount("PLACED") + getCount("PROCESSING") + getCount("PENDING");
  const packedAndTransitCount =
    getCount("PACKED") + getCount("SHIPPED") + getCount("OUT_FOR_DELIVERY");
  const deliveredCount = getCount("DELIVERED");
  const returnCount =
    getCount("RETURN_INITIATED") +
    getCount("RETURNED") +
    getCount("RTO_INITIATED") +
    getCount("RTO_IN_TRANSIT") +
    getCount("RTO_DELIVERED");
  const cancelledCount = getCount("CANCELLED");
  const cancelledRevenue = getRev("CANCELLED");

  const nonCancelledCount = Math.max(0, periodOrders - cancelledCount);
  const fulfillmentRate =
    nonCancelledCount > 0 ? Math.round((deliveredCount / nonCancelledCount) * 100) : 0;

  const pipelineDenominator = Math.max(
    1,
    toProcessCount + packedAndTransitCount + deliveredCount + returnCount + cancelledCount
  );

  // Payment breakdown (filtered)
  const paymentMethods = (data?.paymentMethodSummary?.breakdown ?? [])
    .filter((pm) => pm.count > 0)
    .sort((a, b) => b.count - a.count);

  const recentOrders = data?.recentOrders?.orders ?? [];

  // Targets
  const targets: SalesTargetsData = data?.salesTargets ?? {
    monthlyRevenueTarget: 2000000,
    monthlyOrdersTarget: 500,
    currentRevenue: periodRevenue,
    currentOrders: periodOrders,
    revenueProgressPercentage: 0,
    ordersProgressPercentage: 0,
    month: new Date().toLocaleDateString("en-US", { month: "long" }),
    year: new Date().getFullYear(),
  };

  const currentMonthRevenue = targets.currentRevenue ?? 0;
  const monthlyRevenueGoal = targets.monthlyRevenueTarget || 2000000;
  const revenueGoalPct = Math.min(100, Math.round((currentMonthRevenue / monthlyRevenueGoal) * 100));

  const currentMonthOrders = targets.currentOrders ?? 0;
  const monthlyOrdersGoal = targets.monthlyOrdersTarget || 500;
  const ordersGoalPct = Math.min(100, Math.round((currentMonthOrders / monthlyOrdersGoal) * 100));

  const stockAlertsCount = summary?.totalInventoryAlerts ?? 0;
  const refundRequestsCount = summary?.refundRequests ?? 0;

  return (
    <div className="space-y-4 pb-10 w-full min-w-0 max-w-full animate-fade-in">
      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
            <span className="font-semibold">{error}</span>
          </div>
          <button
            onClick={handleManualRefresh}
            className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold hover:bg-rose-700 transition cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      <FailedRefundsBanner refreshKey={data} />

      {/* =========================================================
          1. COMMAND HEADER WITH QUICK FILTERS & CALENDAR DATE RANGE
          ========================================================= */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white/95 px-5 py-3.5 rounded-2xl border border-[#E8DFC0]/70 shadow-[0_2px_10px_rgba(0,0,0,0.03)] relative z-30">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-fraunces text-lg sm:text-xl font-bold text-[#2A241E] tracking-tight">
              Store Overview
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-[#F5EFE9] text-[#EA580C] border border-[#E8DFC0]/80">
              {activeFilterLabel}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Today: <strong className="text-slate-800">₹{formatFullINR(summary?.todayRevenue ?? 0)}</strong> across{" "}
            <strong className="text-slate-800">{summary?.todayOrders ?? 0}</strong> order(s)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Quick Period Switcher */}
          <div className="inline-flex items-center bg-[#F5EFE9] p-1 rounded-xl border border-[#E8DFC0]/60">
            {QUICK_PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectQuickPeriod(p.id)}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  period === p.id
                    ? "bg-white text-[#EA580C] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Calendar Date Range Picker Button + Popover */}
          <div className="relative" ref={calendarRef}>
            <button
              type="button"
              onClick={() => setCalendarOpen((prev) => !prev)}
              className={`clay-button inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold transition cursor-pointer ${
                period === "custom"
                  ? "border-orange-400 bg-orange-50 text-[#EA580C]"
                  : "text-slate-700 hover:text-orange-600"
              }`}
              title="Select custom From–To date range"
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>
                {period === "custom" && appliedStartDate && appliedEndDate
                  ? activeShortLabel
                  : "Date Range"}
              </span>
            </button>

            {calendarOpen && (
              <div className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl bg-white border border-[#E8DFC0] shadow-2xl p-4 z-50 space-y-3.5 animate-fade-in">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-[#EA580C]" />
                    <span className="font-fraunces text-sm font-bold text-[#2A241E]">
                      Select Date Range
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

                {/* Quick Presets */}
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: "Last 14D", days: 14 },
                    { label: "Last 60D", days: 60 },
                    { label: "Last 90D", days: 90 },
                  ].map((preset) => (
                    <button
                      key={preset.days}
                      type="button"
                      onClick={() => applyDatePresetDays(preset.days)}
                      className="px-2.5 py-1 rounded-lg bg-[#FAF7F3] border border-[#E8DFC0]/80 text-[11px] font-bold text-slate-700 hover:border-orange-300 hover:text-[#EA580C] cursor-pointer transition"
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
                        setPeriod("all");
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
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            className="clay-button inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 hover:text-orange-600 transition cursor-pointer disabled:opacity-50"
            title="Refresh metrics"
          >
            <RotateCcw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
          </button>

          <Link
            href="/admin/dashboard/products"
            className="clay-btn-orange inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white transition"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Products</span>
          </Link>
        </div>
      </div>

      {/* =========================================================
          2. TOP 4 PRIMARY KPI CARDS (FILTERED BY PERIOD / DATE RANGE)
          ========================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 w-full min-w-0">
        {/* KPI 1: Revenue */}
        <Link
          href="/admin/dashboard/analytics"
          className="clay-card p-5 flex items-center justify-between gap-4 hover:border-orange-300/80 transition group min-w-0"
        >
          <div className="min-w-0 space-y-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block truncate">
              {period === "all" ? "Total Revenue" : `${activeShortLabel} Revenue`}
            </span>
            <div className="font-fraunces text-2xl sm:text-[26px] font-bold tracking-tight text-[#2A241E] truncate">
              ₹{formatFullINR(periodRevenue)}
            </div>
            <div className="flex items-center gap-2 text-xs flex-wrap">
              {period !== "all" ? (
                <>
                  <span
                    className={`inline-flex items-center gap-0.5 text-[11px] font-bold px-1.5 py-0.5 rounded-md ${
                      (growth?.revenuePercentage ?? 0) >= 0
                        ? "text-[#20BF6B] bg-[#20BF6B]/10"
                        : "text-rose-600 bg-rose-50"
                    }`}
                  >
                    {(growth?.revenuePercentage ?? 0) >= 0 ? (
                      <TrendingUp className="h-3 w-3" />
                    ) : (
                      <TrendingDown className="h-3 w-3" />
                    )}
                    {growth?.revenuePercentage ?? 0}%
                  </span>
                  <span className="text-[11px] text-slate-400 font-medium">
                    All-time ₹{formatCompactINR(allTimeRevenue)}
                  </span>
                </>
              ) : (
                <span className="text-[11px] text-slate-500 font-medium">
                  Non-cancelled store sales
                </span>
              )}
            </div>
          </div>

          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FF8C38] to-[#EA580C] text-white shadow-[0_6px_16px_rgba(249,115,22,0.28)] group-hover:scale-105 transition">
            <IndianRupee className="h-5 w-5 stroke-[2.4]" />
          </div>
        </Link>

        {/* KPI 2: Orders */}
        <Link
          href="/admin/dashboard/orders"
          className="clay-card p-5 flex items-center justify-between gap-4 hover:border-orange-300/80 transition group min-w-0"
        >
          <div className="min-w-0 space-y-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block truncate">
              {period === "all" ? "Total Orders" : `${activeShortLabel} Orders`}
            </span>
            <div className="font-fraunces text-2xl sm:text-[26px] font-bold tracking-tight text-[#2A241E]">
              {periodOrders.toLocaleString("en-IN")}
            </div>
            <div className="flex items-center gap-2 text-xs flex-wrap">
              <span className="text-[11px] font-semibold text-slate-500">
                {packedAndTransitCount} in transit • {toProcessCount} pending
              </span>
              {period !== "all" && (
                <span className="text-[11px] text-slate-400 font-medium">
                  (All: {allTimeOrders})
                </span>
              )}
            </div>
          </div>

          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FF8C38] to-[#EA580C] text-white shadow-[0_6px_16px_rgba(249,115,22,0.28)] group-hover:scale-105 transition">
            <ShoppingBag className="h-5 w-5 stroke-[2.3]" />
          </div>
        </Link>

        {/* KPI 3: Customers */}
        <Link
          href="/admin/dashboard/customers"
          className="clay-card p-5 flex items-center justify-between gap-4 hover:border-slate-300 transition group min-w-0"
        >
          <div className="min-w-0 space-y-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block truncate">
              {period === "all" ? "Total Customers" : "New Customers"}
            </span>
            <div className="font-fraunces text-2xl sm:text-[26px] font-bold tracking-tight text-[#2A241E]">
              {periodCustomers.toLocaleString("en-IN")}
            </div>
            <div className="flex items-center gap-2 text-xs flex-wrap">
              <span className="text-[11px] font-bold text-[#20BF6B] bg-[#20BF6B]/10 px-1.5 py-0.5 rounded-md">
                +{summary?.periodMetrics?.newCustomers ?? 0} in range
              </span>
              <span className="text-[11px] text-slate-400 font-medium">
                Total: {summary?.totalCustomers ?? 0}
              </span>
            </div>
          </div>

          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#334155] to-[#0F172A] text-white shadow-[0_6px_16px_rgba(30,41,59,0.24)] group-hover:scale-105 transition">
            <Users className="h-5 w-5 stroke-[2.3]" />
          </div>
        </Link>

        {/* KPI 4: Inventory Alerts (Stock Health only — clean & distinct) */}
        <Link
          href="/admin/dashboard/products"
          className="clay-card p-5 flex items-center justify-between gap-4 hover:border-orange-300/80 transition group min-w-0"
        >
          <div className="min-w-0 space-y-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block truncate">
              Inventory Alerts
            </span>
            <div className="font-fraunces text-2xl sm:text-[26px] font-bold tracking-tight text-[#2A241E]">
              {stockAlertsCount}
            </div>
            <div className="flex items-center gap-2 text-xs flex-wrap">
              <span
                className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md ${
                  stockAlertsCount > 0
                    ? "text-rose-700 bg-rose-50"
                    : "text-[#20BF6B] bg-[#20BF6B]/10"
                }`}
              >
                {stockAlertsCount > 0 ? `${stockAlertsCount} needs restock` : "Stock Healthy"}
              </span>
              <span className="text-[11px] text-slate-400 font-medium">
                {summary?.outOfStockProducts ?? 0} out • {summary?.lowStockProducts ?? 0} low
              </span>
            </div>
          </div>

          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FF8C38] to-[#EA580C] text-white shadow-[0_6px_16px_rgba(249,115,22,0.28)] group-hover:scale-105 transition">
            <Package className="h-5 w-5 stroke-[2.3]" />
          </div>
        </Link>
      </div>

      {/* =========================================================
          3. 4 ADDITIONAL OPERATIONAL KPI CARDS (DISTINCT & SYNCED)
          ========================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 w-full min-w-0">
        {/* KPI 5: Units Sold */}
        <Link
          href="/admin/dashboard/analytics"
          className="clay-card p-4 sm:p-5 flex items-center justify-between gap-3 hover:border-orange-300/70 transition min-w-0"
        >
          <div className="min-w-0 space-y-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block truncate">
              Units Sold
            </span>
            <div className="font-fraunces text-xl sm:text-2xl font-bold text-[#2A241E] truncate">
              {totalItemsSold.toLocaleString("en-IN")}
            </div>
            <p className="text-[11px] text-slate-500 font-medium truncate">
              {nonCancelledCount} active order(s) in {activeShortLabel}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#EA580C] border border-orange-200/60">
            <Receipt className="h-4 w-4 stroke-[2.2]" />
          </div>
        </Link>

        {/* KPI 6: Delivered & Fulfillment Rate */}
        <Link
          href="/admin/dashboard/shipments"
          className="clay-card p-4 sm:p-5 flex items-center justify-between gap-3 hover:border-emerald-300/70 transition min-w-0"
        >
          <div className="min-w-0 space-y-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block truncate">
              Delivered Orders
            </span>
            <div className="font-fraunces text-xl sm:text-2xl font-bold text-emerald-700">
              {deliveredCount.toLocaleString("en-IN")}
            </div>
            <p className="text-[11px] text-slate-500 font-medium truncate">
              {fulfillmentRate}% completion • {packedAndTransitCount} in transit
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/60">
            <CheckCircle2 className="h-4 w-4 stroke-[2.2]" />
          </div>
        </Link>

        {/* KPI 7: Cancelled Orders & Lost Value */}
        <Link
          href="/admin/dashboard/orders"
          className="clay-card p-4 sm:p-5 flex items-center justify-between gap-3 hover:border-rose-300/70 transition min-w-0"
        >
          <div className="min-w-0 space-y-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block truncate">
              Cancelled Orders
            </span>
            <div className="font-fraunces text-xl sm:text-2xl font-bold text-rose-700">
              {cancelledCount.toLocaleString("en-IN")}
            </div>
            <p className="text-[11px] text-slate-500 font-medium truncate">
              ₹{formatFullINR(cancelledRevenue)} cancelled value
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-200/60">
            <XCircle className="h-4 w-4 stroke-[2.2]" />
          </div>
        </Link>

        {/* KPI 8: Returns & Refunds */}
        <Link
          href="/admin/dashboard/orders"
          className="clay-card p-4 sm:p-5 flex items-center justify-between gap-3 hover:border-purple-300/70 transition min-w-0"
        >
          <div className="min-w-0 space-y-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block truncate">
              Returns &amp; Refunds
            </span>
            <div className="font-fraunces text-xl sm:text-2xl font-bold text-purple-700 truncate">
              {(period === "all" ? (summary?.totalRefundRequests ?? returnCount) : returnCount).toLocaleString("en-IN")}
            </div>
            <p className="text-[11px] text-slate-500 font-medium truncate">
              {refundRequestsCount} open • {summary?.totalRefundRequests ?? 0} total return(s)
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600 border border-purple-200/60">
            <RotateCcw className="h-4 w-4 stroke-[2.2]" />
          </div>
        </Link>
      </div>

      {/* =========================================================
          4. CHARTS & PIPELINE ROW (8 + 4 GRID)
          ========================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 w-full min-w-0">
        {/* LEFT (8 Cols): Sales & Orders Trend Chart + Payment Mix */}
        <div className="clay-card p-5 lg:col-span-8 flex flex-col justify-between gap-4 min-w-0">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[#EA580C]" />
                <h2 className="font-fraunces text-base sm:text-lg font-bold text-[#2A241E]">
                  Sales &amp; Orders Trend
                </h2>
              </div>
              <p className="text-xs text-slate-400 font-medium">
                {activeFilterLabel} performance overview
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex bg-[#F5EFE9] p-1 rounded-xl text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setChartMetric("revenue")}
                  className={`px-3 py-1 rounded-lg cursor-pointer transition ${
                    chartMetric === "revenue" ? "bg-white text-[#EA580C] shadow-xs" : "text-slate-500"
                  }`}
                >
                  Revenue
                </button>
                <button
                  type="button"
                  onClick={() => setChartMetric("orders")}
                  className={`px-3 py-1 rounded-lg cursor-pointer transition ${
                    chartMetric === "orders" ? "bg-white text-[#EA580C] shadow-xs" : "text-slate-500"
                  }`}
                >
                  Orders
                </button>
              </div>
              <Link
                href="/admin/dashboard/analytics"
                className="clay-button px-3 py-1.5 text-xs font-bold text-slate-700 hover:text-orange-600 transition"
              >
                Analytics →
              </Link>
            </div>
          </div>

          {points.length > 1 && hasChartData ? (
            <div className="relative">
              <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-44 overflow-visible">
                <defs>
                  <linearGradient id="kickatAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F97316" stopOpacity="0.26" />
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

                <path d={areaPath} fill="url(#kickatAreaGrad)" />
                <path
                  d={linePath}
                  fill="none"
                  stroke="#EA580C"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {points.map((p, idx) => {
                  const active = hoveredPointIdx === idx;
                  return (
                    <g
                      key={p.pt.date || idx}
                      onMouseEnter={() => setHoveredPointIdx(idx)}
                      onMouseLeave={() => setHoveredPointIdx(null)}
                      className="cursor-pointer"
                    >
                      <circle cx={p.x} cy={p.y} r="12" fill="transparent" />
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={active ? "5" : "3.2"}
                        fill={active ? "#EA580C" : "#FFFFFF"}
                        stroke="#EA580C"
                        strokeWidth="2"
                      />
                    </g>
                  );
                })}
              </svg>

              {hoveredPointIdx !== null && points[hoveredPointIdx] && (
                <div className="absolute top-1 right-2 rounded-xl bg-[#2A241E] text-white px-3 py-1.5 text-xs font-semibold shadow-lg pointer-events-none">
                  <span className="text-orange-300 font-bold">{points[hoveredPointIdx].pt.label}:</span>{" "}
                  ₹{formatFullINR(points[hoveredPointIdx].pt.revenue)} ({points[hoveredPointIdx].pt.ordersCount} orders)
                </div>
              )}

              <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold px-2 pt-1">
                <span>{chartData[0]?.label}</span>
                <span>{chartData[Math.floor(chartData.length / 2)]?.label}</span>
                <span>{chartData[chartData.length - 1]?.label}</span>
              </div>
            </div>
          ) : (
            <div className="h-44 rounded-2xl bg-[#FAF7F3] border border-[#E8DFC0]/60 flex flex-col items-center justify-center text-center p-4 gap-2">
              <p className="text-xs font-bold text-slate-700">
                No order activity recorded in {activeFilterLabel}
              </p>
              {period !== "all" && (
                <button
                  type="button"
                  onClick={() => setPeriod("all")}
                  className="px-3.5 py-1.5 rounded-xl bg-white border border-orange-200 text-xs font-bold text-[#EA580C] hover:bg-orange-50 cursor-pointer"
                >
                  View All-Time Trend
                </button>
              )}
            </div>
          )}

          {/* Clean Payment Mix Footer */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3 flex-wrap text-xs">
            <span className="font-bold text-slate-500 flex items-center gap-1.5">
              <CreditCard className="h-4 w-4 text-slate-400" /> Payment Methods ({activeShortLabel})
            </span>
            {paymentMethods.length > 0 ? (
              <div className="flex items-center gap-2 flex-wrap">
                {paymentMethods.map((pm) => (
                  <span
                    key={pm.method}
                    className="px-2.5 py-1 rounded-lg bg-[#FAF7F3] border border-[#E8DFC0]/60 font-bold text-slate-700 text-[11px]"
                  >
                    {pm.method}: {pm.count} ({pm.percentage}%)
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-slate-400">No active orders in {activeShortLabel}</span>
            )}
          </div>
        </div>

        {/* RIGHT (4 Cols): Order Status Mix (Filtered) + Monthly Targets */}
        <div className="clay-card p-5 lg:col-span-4 flex flex-col justify-between gap-4 min-w-0">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-fraunces text-base font-bold text-[#2A241E]">
                  Order Status Mix
                </h2>
                <p className="text-[11px] text-slate-400 font-medium">
                  {activeFilterLabel} distribution
                </p>
              </div>
              <Link href="/admin/dashboard/shipments" className="text-xs font-bold text-[#EA580C] hover:underline">
                Shipments →
              </Link>
            </div>

            <div className="space-y-2.5 text-xs">
              {[
                { label: "To Process", count: toProcessCount, color: "bg-orange-500" },
                { label: "Packed & In Transit", count: packedAndTransitCount, color: "bg-indigo-500" },
                { label: "Delivered", count: deliveredCount, color: "bg-emerald-500" },
                { label: "Returns & QC", count: returnCount, color: "bg-purple-500" },
                { label: "Cancelled", count: cancelledCount, color: "bg-rose-400" },
              ].map((row) => {
                const pct = periodOrders > 0 ? Math.round((row.count / pipelineDenominator) * 100) : 0;
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-600">{row.label}</span>
                      <span className="font-extrabold text-[#2A241E]">
                        {row.count} <span className="text-slate-400 font-medium">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${row.color} transition-all duration-500`}
                        style={{ width: `${row.count > 0 ? Math.max(4, pct) : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Monthly Targets */}
          <div className="pt-3 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Target className="h-4 w-4 text-[#EA580C]" />
                <span className="font-fraunces text-sm font-bold text-[#2A241E]">
                  {targets.month.slice(0, 3)} {targets.year} Targets
                </span>
              </div>
              <button
                type="button"
                onClick={handleOpenTargetModal}
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 hover:text-orange-600 cursor-pointer"
              >
                <Sliders className="h-3 w-3" /> Edit
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="clay-inset p-2.5 rounded-xl space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-slate-600">Revenue</span>
                  <span className="font-extrabold text-[#EA580C]">{revenueGoalPct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#E4DCD3] overflow-hidden">
                  <div
                    className="bg-[#EA580C] h-full rounded-full transition-all duration-500"
                    style={{ width: `${revenueGoalPct}%` }}
                  />
                </div>
                <div className="text-[10px] text-slate-500 truncate">
                  ₹{formatCompactINR(currentMonthRevenue)} / ₹{formatCompactINR(monthlyRevenueGoal)}
                </div>
              </div>

              <div className="clay-inset p-2.5 rounded-xl space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-slate-600">Orders</span>
                  <span className="font-extrabold text-[#EA580C]">{ordersGoalPct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#E4DCD3] overflow-hidden">
                  <div
                    className="bg-[#1E293B] h-full rounded-full transition-all duration-500"
                    style={{ width: `${ordersGoalPct}%` }}
                  />
                </div>
                <div className="text-[10px] text-slate-500 truncate">
                  {currentMonthOrders} / {monthlyOrdersGoal}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================
          5. FULL-LENGTH RECENT STORE ORDERS TABLE (FILTERED BY DATE)
          ========================================================= */}
      <div className="clay-card p-5 w-full min-w-0">
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 gap-3 flex-wrap">
          <div>
            <h2 className="font-fraunces text-base sm:text-lg font-bold text-[#2A241E]">
              Recent Store Orders
            </h2>
            <p className="text-xs text-slate-400 font-medium">
              Showing orders in {activeFilterLabel} — click any order to inspect shipping, Delhivery AWB &amp; QC
            </p>
          </div>
          <Link
            href="/admin/dashboard/orders"
            className="clay-button px-3.5 py-2 text-xs font-bold text-slate-700 hover:text-orange-600 transition inline-flex items-center gap-1.5"
          >
            <span>Manage All Orders</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentOrders.length > 0 ? (
          <div className="overflow-x-auto mt-2">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3 pr-4">Order Number</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Items</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 pl-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentOrders.map((ord) => {
                  const badge = getStatusBadgeStyle(ord.orderStatus);
                  return (
                    <tr key={ord.id} className="hover:bg-[#FAF7F3] transition">
                      <td className="py-3.5 pr-4 font-mono font-bold text-[#2A241E] whitespace-nowrap">
                        #{ord.orderNumber}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-bold text-slate-800">{ord.customer?.name || "Customer"}</div>
                        {ord.customer?.phone && (
                          <div className="text-[11px] text-slate-400">{ord.customer.phone}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 max-w-sm">
                        <div className="truncate font-medium">
                          {ord.itemsSummary || `${ord.itemsCount} item(s)`}
                        </div>
                        <div className="text-[11px] text-slate-400">{ord.itemsCount} unit(s)</div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-bold text-slate-700">{ord.paymentMethod}</span>
                        <span className="block text-[11px] text-slate-400">{ord.paymentStatus}</span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold border ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-slate-500">
                        {new Date(ord.createdAt).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="py-3.5 px-4 text-right font-black text-[#2A241E] whitespace-nowrap">
                        ₹{formatFullINR(ord.grandTotal)}
                      </td>
                      <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                        <Link
                          href={`/admin/dashboard/orders/${ord.id}`}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-orange-50 text-[#EA580C] font-bold hover:bg-orange-100 transition text-xs"
                        >
                          <span>View</span>
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-10 text-center text-xs text-slate-400">
            No orders found in {activeFilterLabel}.
          </div>
        )}
      </div>

      {/* =========================================================
          TARGET SETTINGS MODAL
          ========================================================= */}
      {isTargetModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-fade-in"
          onClick={() => !isSavingTargets && setIsTargetModalOpen(false)}
        >
          <div
            className="clay-modal w-full max-w-md p-6 space-y-5 relative shadow-2xl border border-[#E8DFC0]/80"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF8C38] via-[#F97316] to-[#EA580C] text-white">
                  <Target className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-fraunces text-base font-bold text-[#2A241E]">
                    Monthly Sales Targets
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Configure KPI goals for {targets.month} {targets.year}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isSavingTargets && setIsTargetModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-2 rounded-lg hover:bg-slate-100 transition cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTargets} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                  <span>Monthly Revenue Target (₹)</span>
                  <span className="text-[10px] text-slate-400 font-semibold">
                    Current: ₹{formatCompactINR(currentMonthRevenue)}
                  </span>
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-3 text-slate-400 font-bold text-sm">₹</span>
                  <input
                    type="number"
                    min={1000}
                    step={10000}
                    value={targetRevenueInput}
                    onChange={(e) => setTargetRevenueInput(Number(e.target.value) || 0)}
                    required
                    className="clay-inset w-full pl-8 pr-3 py-2.5 text-sm font-extrabold text-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400/50"
                  />
                </div>
                <div className="flex items-center gap-1.5 pt-1">
                  {[
                    { label: "₹5L", val: 500000 },
                    { label: "₹10L", val: 1000000 },
                    { label: "₹20L", val: 2000000 },
                    { label: "₹50L", val: 5000000 },
                  ].map((p) => (
                    <button
                      type="button"
                      key={p.val}
                      onClick={() => setTargetRevenueInput(p.val)}
                      className={`px-2.5 py-1 rounded-lg text-[10.5px] font-extrabold transition cursor-pointer ${
                        targetRevenueInput === p.val
                          ? "bg-[#EA580C] text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                  <span>Monthly Orders Target</span>
                  <span className="text-[10px] text-slate-400 font-semibold">
                    Current: {currentMonthOrders.toLocaleString("en-IN")} orders
                  </span>
                </label>
                <input
                  type="number"
                  min={1}
                  step={10}
                  value={targetOrdersInput}
                  onChange={(e) => setTargetOrdersInput(Number(e.target.value) || 0)}
                  required
                  className="clay-inset w-full px-3 py-2.5 text-sm font-extrabold text-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-400/50"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsTargetModalOpen(false)}
                  disabled={isSavingTargets}
                  className="clay-button px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingTargets || targetSaveSuccess}
                  className="clay-btn-orange px-5 py-2 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-70"
                >
                  {targetSaveSuccess ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Saved!</span>
                    </>
                  ) : isSavingTargets ? (
                    <span>Saving...</span>
                  ) : (
                    <span>Save Targets</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
