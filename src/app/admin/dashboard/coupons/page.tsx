"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Archive,
  Copy,
  Edit2,
  Plus,
  Search,
  TicketPercent,
  Power,
  AlertTriangle,
} from "lucide-react";
import {
  AdminCoupon,
  AdminCouponsService,
  CouponPayload,
  CouponReportSummary,
} from "@/services/adminCouponsService";
import { CouponFormModal } from "@/components/coupons/CouponFormModal";

const STATUS_BADGE: Record<string, string> = {
  ACTIVE: "bg-emerald-100 text-emerald-800 border-emerald-200",
  SCHEDULED: "bg-blue-100 text-blue-800 border-blue-200",
  OFF: "bg-slate-100 text-slate-700 border-slate-200",
  EXPIRED: "bg-amber-100 text-amber-800 border-amber-200",
  LIMIT_REACHED: "bg-orange-100 text-orange-800 border-orange-200",
  ARCHIVED: "bg-rose-50 text-rose-700 border-rose-200",
};

export default function CouponsPage() {
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [report, setReport] = useState<CouponReportSummary | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<AdminCoupon | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await AdminCouponsService.list({
        search: search.trim() || undefined,
        status: statusFilter !== "ALL" ? statusFilter : undefined,
      });
      setCoupons(res.data || []);
      setReport(res.report || null);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load coupons.");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleSave = async (payload: CouponPayload, editId?: string) => {
    if (editId) {
      const res = await AdminCouponsService.update(editId, payload);
      showToast(res.message || "Coupon updated.");
    } else {
      const res = await AdminCouponsService.create(payload);
      showToast(res.message || "Coupon created.");
    }
    await loadData();
  };

  const handleToggle = async (coupon: AdminCoupon) => {
    try {
      const res = await AdminCouponsService.toggle(coupon.id, !coupon.isActive);
      showToast(res.message);
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Could not update coupon status.");
    }
  };

  const handleDuplicate = async (coupon: AdminCoupon) => {
    try {
      const res = await AdminCouponsService.duplicate(coupon.id);
      showToast(res.message);
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Could not duplicate coupon.");
    }
  };

  const handleArchive = async (coupon: AdminCoupon) => {
    if (!window.confirm(`Archive coupon ${coupon.code}? It will be turned OFF and kept for order history.`)) {
      return;
    }
    try {
      const res = await AdminCouponsService.archive(coupon.id);
      showToast(res.message);
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Could not archive coupon.");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-fraunces text-2xl sm:text-3xl font-bold text-[#2A241E] flex items-center gap-2.5">
            <TicketPercent className="h-7 w-7 text-orange-500" />
            Coupons & Offers
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Manage discount codes, first-order offers, auto-apply rules, and usage reports.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingCoupon(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-orange-500 text-white text-xs font-bold shadow-sm hover:bg-orange-600 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add Coupon
        </button>
      </div>

      {toast && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-bold text-emerald-800">
          {toast}
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-bold text-red-700">
          {error}
        </div>
      )}

      {/* Report Summary Cards */}
      {report && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="clay-card p-4">
            <span className="text-[11px] font-bold uppercase text-slate-400">Active Coupons</span>
            <p className="text-2xl font-black text-[#2A241E] mt-1">{report.activeCoupons}</p>
            <span className="text-[11px] text-slate-500">of {report.totalCoupons} total</span>
          </div>
          <div className="clay-card p-4">
            <span className="text-[11px] font-bold uppercase text-slate-400">Times Used</span>
            <p className="text-2xl font-black text-[#2A241E] mt-1">{report.totalUses}</p>
            <span className="text-[11px] text-slate-500">{report.releasedCount} released</span>
          </div>
          <div className="clay-card p-4">
            <span className="text-[11px] font-bold uppercase text-slate-400">Orders</span>
            <p className="text-2xl font-black text-[#2A241E] mt-1">{report.totalOrders}</p>
            <span className="text-[11px] text-slate-500">{report.activeReservations} reserved</span>
          </div>
          <div className="clay-card p-4">
            <span className="text-[11px] font-bold uppercase text-slate-400">Total Discount</span>
            <p className="text-2xl font-black text-emerald-700 mt-1">
              ₹{report.totalDiscountRupees.toLocaleString("en-IN")}
            </p>
            <span className="text-[11px] text-slate-500">Committed &amp; reserved</span>
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="clay-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by code or title..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:border-orange-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white focus:outline-none focus:border-orange-500"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="OFF">Off</option>
          <option value="SCHEDULED">Scheduled</option>
          <option value="EXPIRED">Expired</option>
          <option value="LIMIT_REACHED">Limit Reached</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>

      {/* Table */}
      <div className="clay-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Code &amp; Title</th>
                <th className="px-4 py-3">Discount</th>
                <th className="px-4 py-3">Rules</th>
                <th className="px-4 py-3">Usage</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400 font-semibold">
                    Loading coupons...
                  </td>
                </tr>
              ) : coupons.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400 font-semibold">
                    No coupons found.
                  </td>
                </tr>
              ) : (
                coupons.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-lg bg-orange-50 border border-dashed border-orange-300 text-orange-800 font-black tracking-wider">
                          {c.code}
                        </span>
                        {c.autoApply && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                            AUTO
                          </span>
                        )}
                      </div>
                      <p className="text-slate-600 font-medium mt-1">{c.title}</p>
                      {c.missingMaxDiscountWarning && (
                        <p className="text-[10.5px] text-amber-700 font-semibold flex items-center gap-1 mt-0.5">
                          <AlertTriangle className="h-3 w-3" /> No max discount cap
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-bold text-[#2A241E]">
                      {c.label}
                      {c.minOrderRupees > 0 && (
                        <p className="text-[11px] font-normal text-slate-500">
                          Min order ₹{c.minOrderRupees}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      <p>{c.audience === "FIRST_ORDER" ? "First order only" : "Everyone"}</p>
                      <p className="text-[11px] text-slate-400">
                        {c.perCustomerLimit ? `${c.perCustomerLimit}/customer` : "Unlimited/customer"}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[#2A241E]">
                        {c.usedCount}
                        {c.totalUsageLimit ? ` / ${c.totalUsageLimit}` : ""}
                      </p>
                      <p className="text-[11px] text-emerald-700 font-semibold">
                        ₹{c.totalDiscountRupees.toLocaleString("en-IN")} saved
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${
                          STATUS_BADGE[c.status] || STATUS_BADGE.OFF
                        }`}
                      >
                        {c.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        {!c.isArchived && (
                          <button
                            type="button"
                            onClick={() => void handleToggle(c)}
                            title={c.isActive ? "Turn OFF" : "Turn ON"}
                            className={`p-2 rounded-xl border ${
                              c.isActive
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                : "border-slate-200 bg-white text-slate-500 hover:bg-slate-100"
                            }`}
                          >
                            <Power className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCoupon(c);
                            setModalOpen(true);
                          }}
                          title="Edit"
                          className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDuplicate(c)}
                          title="Duplicate"
                          className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        {!c.isArchived && (
                          <button
                            type="button"
                            onClick={() => void handleArchive(c)}
                            title="Archive"
                            className="p-2 rounded-xl border border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
                          >
                            <Archive className="h-3.5 w-3.5" />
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

      <CouponFormModal
        open={modalOpen}
        coupon={editingCoupon}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
