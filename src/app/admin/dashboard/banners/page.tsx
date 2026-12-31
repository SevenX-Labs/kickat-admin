"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Copy,
  Edit2,
  GripVertical,
  Image as ImageIcon,
  Plus,
  Power,
  TicketPercent,
  Trash2,
} from "lucide-react";
import {
  AdminBanner,
  AdminBannersService,
  BannerPayload,
} from "@/services/adminBannersService";
import { BannerFormModal } from "@/components/banners/BannerFormModal";

const STATUS_BADGE: Record<string, string> = {
  ACTIVE: "bg-emerald-100 text-emerald-800 border-emerald-200",
  SCHEDULED: "bg-blue-100 text-blue-800 border-blue-200",
  EXPIRED: "bg-amber-100 text-amber-800 border-amber-200",
  OFF: "bg-slate-100 text-slate-700 border-slate-200",
};

function fmtIst(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

export default function BannersPage() {
  const [banners, setBanners] = useState<AdminBanner[]>([]);
  const [meta, setMeta] = useState<{ activeCount: number; maxActive: number }>({
    activeCount: 0,
    maxActive: 5,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminBanner | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await AdminBannersService.list();
      setBanners(res.data || []);
      if (res.meta) setMeta(res.meta);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load banners.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleSave = async (payload: BannerPayload, editId?: string) => {
    if (editId) {
      const res = await AdminBannersService.update(editId, payload);
      showToast(res.message);
    } else {
      const res = await AdminBannersService.create(payload);
      showToast(res.message);
    }
    await loadData();
  };

  const handleToggle = async (b: AdminBanner) => {
    try {
      const res = await AdminBannersService.toggle(b.id, !b.isActive);
      showToast(res.message);
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Could not toggle banner.");
    }
  };

  const handleDuplicate = async (b: AdminBanner) => {
    try {
      const res = await AdminBannersService.duplicate(b.id);
      showToast(res.message);
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Could not duplicate banner.");
    }
  };

  const handleDelete = async (b: AdminBanner) => {
    if (!window.confirm(`Delete banner "${b.internalName}"? This cannot be undone.`)) return;
    try {
      const res = await AdminBannersService.remove(b.id);
      showToast(res.message);
      await loadData();
    } catch (err: any) {
      setError(err?.response?.data?.message || "Could not delete banner.");
    }
  };

  const handleDrop = async (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const next = [...banners];
    const fromIdx = next.findIndex((x) => x.id === dragId);
    const toIdx = next.findIndex((x) => x.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setBanners(next);
    setDragId(null);
    try {
      await AdminBannersService.reorder(next.map((x) => x.id));
      showToast("Banner order updated.");
    } catch (err: any) {
      setError(err?.response?.data?.message || "Could not reorder banners.");
      await loadData();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-fraunces text-2xl sm:text-3xl font-bold text-[#2A241E] flex items-center gap-2.5">
            <ImageIcon className="h-7 w-7 text-orange-500" />
            Homepage Banners
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Drag rows to reorder. Active: <strong>{meta.activeCount} / {meta.maxActive}</strong>.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-orange-500 text-white text-xs font-bold shadow-sm hover:bg-orange-600 transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add Banner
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

      <div className="clay-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-3 py-3 w-8"></th>
                <th className="px-4 py-3">Preview</th>
                <th className="px-4 py-3">Banner</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Dates (IST)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400 font-semibold">
                    Loading banners...
                  </td>
                </tr>
              ) : banners.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400 font-semibold">
                    No banners yet. Click &ldquo;Add Banner&rdquo; to create a Coupon or Image banner.
                  </td>
                </tr>
              ) : (
                banners.map((b, idx) => (
                  <tr
                    key={b.id}
                    draggable
                    onDragStart={() => setDragId(b.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => void handleDrop(b.id)}
                    className={`hover:bg-slate-50/60 ${dragId === b.id ? "opacity-50" : ""}`}
                  >
                    <td className="px-3 py-3 text-slate-300 cursor-grab" title="Drag to reorder">
                      <GripVertical className="h-4 w-4" />
                    </td>
                    <td className="px-4 py-3">
                      {b.bannerKind === "COUPON" ? (
                        <div
                          className={`w-28 h-12 rounded-xl flex items-center justify-center px-2 text-[10px] font-black ${
                            b.theme === "CREAM"
                              ? "bg-[#fef0d5] text-[#c96400] border border-[#f0d7b0]"
                              : b.theme === "NAVY"
                                ? "bg-[#111c24] text-[#ffb84d]"
                                : "bg-orange-500 text-white"
                          }`}
                        >
                          {b.coupon?.discountText || "COUPON"}
                        </div>
                      ) : b.imageUrl ? (
                        <img
                          src={b.imageUrl}
                          alt={b.imageAlt || b.internalName}
                          className="w-28 h-12 object-cover rounded-xl border border-slate-200"
                        />
                      ) : (
                        <div className="w-28 h-12 rounded-xl bg-slate-100 flex items-center justify-center text-[10px] text-slate-400">
                          No image
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#2A241E]">{b.internalName}</div>
                      <div className="text-[11px] text-slate-500">Pos #{idx + 1} · {b.linkUrl}</div>
                      {b.bannerKind === "IMAGE" && !b.mobileImageUrl && (
                        <div className="text-[10.5px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5 inline-flex items-center gap-1 mt-1">
                          <AlertTriangle className="h-3 w-3 text-amber-600" /> Mobile image missing
                        </div>
                      )}
                      {b.couponHiddenOrInactiveWarning && (
                        <div className="text-[10.5px] font-semibold text-amber-700 flex items-center gap-1 mt-0.5">
                          <AlertTriangle className="h-3 w-3" /> Linked coupon is OFF, hidden, expired, or maxed
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 font-bold text-slate-700">
                        {b.bannerKind === "COUPON" ? (
                          <><TicketPercent className="h-3.5 w-3.5 text-orange-500" /> Coupon</>
                        ) : (
                          <><ImageIcon className="h-3.5 w-3.5 text-slate-500" /> Image</>
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-600">
                      <div>{fmtIst(b.startsAt)}</div>
                      <div className="text-slate-400">to {fmtIst(b.endsAt)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${
                          STATUS_BADGE[b.status] || STATUS_BADGE.OFF
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleToggle(b)}
                          title={b.isActive ? "Turn OFF" : "Turn ON"}
                          className={`p-2 rounded-xl border ${
                            b.isActive
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-slate-200 bg-white text-slate-500"
                          }`}
                        >
                          <Power className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(b);
                            setModalOpen(true);
                          }}
                          title="Edit"
                          className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDuplicate(b)}
                          title="Duplicate"
                          className="p-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(b)}
                          title="Delete"
                          className="p-2 rounded-xl border border-rose-200 bg-white text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <BannerFormModal
        open={modalOpen}
        banner={editing}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
