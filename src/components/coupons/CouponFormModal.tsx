"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, X } from "lucide-react";
import type {
  AdminCoupon,
  CouponAudience,
  CouponPayload,
  CouponType,
} from "@/services/adminCouponsService";

interface CouponFormModalProps {
  open: boolean;
  coupon: AdminCoupon | null;
  onClose: () => void;
  onSave: (payload: CouponPayload, editId?: string) => Promise<void>;
}

function toIstInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === "24" ? "00" : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}`;
}

export function CouponFormModal({
  open,
  coupon,
  onClose,
  onSave,
}: CouponFormModalProps) {
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [type, setType] = useState<CouponType>("PERCENT");
  const [value, setValue] = useState("10");
  const [maxDiscountRupees, setMaxDiscountRupees] = useState("50");
  const [minOrderRupees, setMinOrderRupees] = useState("0");
  const [audience, setAudience] = useState<CouponAudience>("FIRST_ORDER");
  const [autoApply, setAutoApply] = useState(true);
  const [perCustomerLimit, setPerCustomerLimit] = useState("1");
  const [totalUsageLimit, setTotalUsageLimit] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [showInList, setShowInList] = useState(true);
  const [isActive, setIsActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (coupon) {
      setCode(coupon.code);
      setTitle(coupon.title);
      setType(coupon.type);
      setValue(String(coupon.value));
      setMaxDiscountRupees(coupon.maxDiscountRupees !== null ? String(coupon.maxDiscountRupees) : "");
      setMinOrderRupees(String(coupon.minOrderRupees ?? 0));
      setAudience(coupon.audience);
      setAutoApply(Boolean(coupon.autoApply));
      setPerCustomerLimit(coupon.perCustomerLimit !== null ? String(coupon.perCustomerLimit) : "");
      setTotalUsageLimit(coupon.totalUsageLimit !== null ? String(coupon.totalUsageLimit) : "");
      setStartsAt(toIstInput(coupon.startsAt));
      setEndsAt(toIstInput(coupon.endsAt));
      setShowInList(Boolean(coupon.showInList));
      setIsActive(Boolean(coupon.isActive));
    } else {
      setCode("");
      setTitle("");
      setType("PERCENT");
      setValue("10");
      setMaxDiscountRupees("50");
      setMinOrderRupees("0");
      setAudience("EVERYONE");
      setAutoApply(false);
      setPerCustomerLimit("1");
      setTotalUsageLimit("");
      setStartsAt("");
      setEndsAt("");
      setShowInList(true);
      setIsActive(false);
    }
  }, [open, coupon]);

  const preview = useMemo(() => {
    const sample = 500;
    const val = Number(value || 0);
    if (!Number.isFinite(val) || val <= 0) return { discount: 0, pay: sample };
    let discount = 0;
    if (type === "PERCENT") {
      discount = Math.floor((sample * Math.round(val * 100)) / 10000);
      const maxD = Number(maxDiscountRupees);
      if (maxDiscountRupees.trim() !== "" && Number.isFinite(maxD) && maxD > 0) {
        discount = Math.min(discount, maxD);
      }
    } else {
      discount = val;
    }
    discount = Math.min(discount, sample - 1);
    return {
      discount: Math.max(0, Number(discount.toFixed(2))),
      pay: Math.max(1, Number((sample - discount).toFixed(2))),
    };
  }, [type, value, maxDiscountRupees]);

  if (!open) return null;

  const missingMaxWarning = type === "PERCENT" && maxDiscountRupees.trim() === "";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanCode = code.trim().toUpperCase();
    const numVal = Number(value);
    const numMin = minOrderRupees.trim() === "" ? 0 : Number(minOrderRupees);
    const numMax = maxDiscountRupees.trim() === "" ? null : Number(maxDiscountRupees);
    const numPerCust = perCustomerLimit.trim() === "" ? null : Number(perCustomerLimit);
    const numTotal = totalUsageLimit.trim() === "" ? null : Number(totalUsageLimit);

    if (!/^[A-Z0-9_-]{3,40}$/.test(cleanCode)) {
      setError("Code must be 3-40 uppercase letters, numbers, hyphens, or underscores.");
      return;
    }
    if (title.trim().length < 2) {
      setError("Enter a short customer-facing title.");
      return;
    }
    if (!Number.isFinite(numVal) || numVal <= 0) {
      setError("Discount value must be greater than 0.");
      return;
    }
    if (type === "PERCENT" && (numVal < 1 || numVal > 100)) {
      setError("Percentage discount must be between 1 and 100.");
      return;
    }
    if (type === "PERCENT" && numMax !== null && (!Number.isFinite(numMax) || numMax <= 0)) {
      setError("Maximum discount must be greater than 0.");
      return;
    }
    if (!Number.isFinite(numMin) || numMin < 0) {
      setError("Minimum order cannot be negative.");
      return;
    }
    if (startsAt && endsAt) {
      const s = new Date(`${startsAt}+05:30`);
      const en = new Date(`${endsAt}+05:30`);
      if (en.getTime() <= s.getTime()) {
        setError("End date must be after start date.");
        return;
      }
    }

    const payload: CouponPayload = {
      code: cleanCode,
      title: title.trim(),
      type,
      value: numVal,
      maxDiscountRupees: type === "PERCENT" ? numMax : null,
      minOrderRupees: numMin,
      audience,
      autoApply,
      perCustomerLimit: numPerCust,
      totalUsageLimit: numTotal,
      startsAt: startsAt ? `${startsAt}:00+05:30` : null,
      endsAt: endsAt ? `${endsAt}:00+05:30` : null,
      showInList,
      isActive,
    };

    try {
      setSaving(true);
      await onSave(payload, coupon?.id);
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Could not save coupon.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#2A241E]/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl border border-slate-200 shadow-2xl">
        <div className="sticky top-0 bg-white px-6 py-4 border-b border-slate-100 flex items-center justify-between z-10">
          <div>
            <h2 className="font-fraunces text-xl font-bold text-[#2A241E]">
              {coupon ? `Edit ${coupon.code}` : "Add Coupon"}
            </h2>
            <p className="text-xs text-slate-500">All dates use India Standard Time (IST).</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Live Preview */}
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-800">Live Preview</span>
            <span className="text-sm font-extrabold text-emerald-900">
              Rs 500 order: customer pays Rs {preview.pay}
            </span>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1">
              <span className="text-xs font-bold text-slate-700">Coupon Code</span>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="KICKAT10"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold uppercase tracking-wider focus:outline-none focus:border-orange-500"
                required
              />
            </label>

            <label className="space-y-1">
              <span className="text-xs font-bold text-slate-700">Audience</span>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value as CouponAudience)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:border-orange-500 bg-white"
              >
                <option value="EVERYONE">Everyone</option>
                <option value="FIRST_ORDER">First Order Only</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-bold text-slate-700">Title</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="10% off your first order"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-orange-500"
              required
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1">
              <span className="text-xs font-bold text-slate-700">Discount Type</span>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as CouponType)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:border-orange-500 bg-white"
              >
                <option value="PERCENT">Percentage (%)</option>
                <option value="FIXED">Fixed Rupees (Rs)</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs font-bold text-slate-700">
                {type === "PERCENT" ? "Discount Percent (1-100)" : "Discount Amount (Rs)"}
              </span>
              <input
                type="number"
                step="0.01"
                min={type === "PERCENT" ? 1 : 0.01}
                max={type === "PERCENT" ? 100 : undefined}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:border-orange-500"
                required
              />
            </label>
          </div>

          {type === "PERCENT" && (
            <div className="space-y-2">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-700">Maximum Discount (Rs)</span>
                <input
                  type="number"
                  step="0.01"
                  min={0.01}
                  value={maxDiscountRupees}
                  onChange={(e) => setMaxDiscountRupees(e.target.value)}
                  placeholder="Optional cap, e.g. 50"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-orange-500"
                />
              </label>
              {missingMaxWarning && (
                <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-800">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                  <span>No maximum discount set. Large orders could receive a very high discount.</span>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="text-xs font-bold text-slate-700">Min Order (Rs)</span>
              <input
                type="number"
                min={0}
                step="1"
                value={minOrderRupees}
                onChange={(e) => setMinOrderRupees(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-orange-500"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-bold text-slate-700">Uses / Customer</span>
              <input
                type="number"
                min={1}
                step="1"
                value={perCustomerLimit}
                onChange={(e) => setPerCustomerLimit(e.target.value)}
                placeholder="Unlimited"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-orange-500"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-bold text-slate-700">Total Uses Limit</span>
              <input
                type="number"
                min={1}
                step="1"
                value={totalUsageLimit}
                onChange={(e) => setTotalUsageLimit(e.target.value)}
                placeholder="Unlimited"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-orange-500"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1">
              <span className="text-xs font-bold text-slate-700">Start Date (IST)</span>
              <input
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-orange-500"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-bold text-slate-700">End Date (IST)</span>
              <input
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-orange-500"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
            <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={autoApply}
                onChange={(e) => setAutoApply(e.target.checked)}
                className="rounded accent-orange-500"
              />
              Auto-apply
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={showInList}
                onChange={(e) => setShowInList(e.target.checked)}
                className="rounded accent-orange-500"
              />
              Show in list
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="rounded accent-orange-500"
              />
              Active (ON)
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-orange-500 text-white text-xs font-bold hover:bg-orange-600 disabled:opacity-60"
            >
              {saving ? "Saving..." : coupon ? "Save Changes" : "Create Coupon"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
