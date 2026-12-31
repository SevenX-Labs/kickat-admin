"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Coins, Loader2, Save } from "lucide-react";
import {
  AdminKickCoinsService,
  KickCoinsSettingsData,
  KickCoinTier,
} from "@/services/adminKickcoinsService";

const DEFAULT_SETTINGS: KickCoinsSettingsData = {
  enabled: false,
  launchedAt: null,
  tiers: [
    { minOrderRupees: 1, maxOrderRupees: 200, minCoins: 10, maxCoins: 40 },
    { minOrderRupees: 200, maxOrderRupees: 500, minCoins: 10, maxCoins: 80 },
    { minOrderRupees: 500, maxOrderRupees: 1000, minCoins: 10, maxCoins: 150 },
    { minOrderRupees: 1000, maxOrderRupees: 1500, minCoins: 10, maxCoins: 500 },
    { minOrderRupees: 1500, maxOrderRupees: null, minCoins: 10, maxCoins: 1000 },
  ],
  chances: { lowPct: 70, midPct: 25, highPct: 4.5, maxPct: 0.5 },
  redeemPercent: 10,
  maxCoinsPerOrder: 1000,
  cardExpiryDays: 7,
  coinExpiryDays: 30,
  returnedCoinMinDays: 7,
  thousandCoinLimitCount: 2,
  thousandCoinWindowDays: 180,
  thousandCoinFallbackCap: 500,
  antiCheatWindowDays: 30,
};

export default function KickCoinsSettingsPanel() {
  const [form, setForm] = useState<KickCoinsSettingsData>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setMessage(null);
    try {
      const data = await AdminKickCoinsService.getSettings();
      setForm(data);
    } catch (err: any) {
      setMessage({
        type: "error",
        text: err?.response?.data?.message || "Could not load KickCoins settings.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const chanceSum =
    Number(form.chances.lowPct || 0) +
    Number(form.chances.midPct || 0) +
    Number(form.chances.highPct || 0) +
    Number(form.chances.maxPct || 0);

  const validateLocal = (): string | null => {
    if (Math.abs(chanceSum - 100) > 0.01) {
      return `Chances must add up to 100% (currently ${chanceSum.toFixed(2)}%).`;
    }
    if (form.redeemPercent < 0 || form.redeemPercent > 100) {
      return "Redeem percent must be between 0 and 100.";
    }
    if (form.maxCoinsPerOrder < 10 || form.maxCoinsPerOrder % 10 !== 0) {
      return "Overall max coins per order must be a multiple of 10.";
    }
    for (let i = 0; i < form.tiers.length; i++) {
      const t = form.tiers[i];
      if (t.minCoins < 10 || t.minCoins % 10 !== 0) {
        return `Range ${i + 1}: minimum coins must be a multiple of 10.`;
      }
      if (t.maxCoins < t.minCoins || t.maxCoins % 10 !== 0) {
        return `Range ${i + 1}: maximum coins must be a multiple of 10 and ≥ minimum.`;
      }
    }
    return null;
  };

  const handleTierChange = (idx: number, key: keyof KickCoinTier, value: string) => {
    setForm((prev) => {
      const tiers = prev.tiers.map((t, i) => {
        if (i !== idx) return t;
        if (key === "maxOrderRupees") {
          return { ...t, maxOrderRupees: value.trim() === "" ? null : Number(value) };
        }
        return { ...t, [key]: Number(value) };
      });
      return { ...prev, tiers };
    });
  };

  const handleSave = async () => {
    const err = validateLocal();
    if (err) {
      setMessage({ type: "error", text: err });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const updated = await AdminKickCoinsService.updateSettings(form);
      setForm((prev) => ({ ...prev, ...updated }));
      setMessage({ type: "success", text: "KickCoins settings saved successfully." });
    } catch (e: any) {
      setMessage({
        type: "error",
        text: e?.response?.data?.message || "Failed to save KickCoins settings.",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-[#EFE7DA] p-8 flex items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin text-[#F99205]" />
        Loading KickCoins settings...
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-[#EFE7DA] shadow-xs overflow-hidden">
      <div className="px-6 py-5 border-b border-[#EFE7DA] flex flex-wrap items-center justify-between gap-4 bg-[#FFFBF5]">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-amber-100 border border-amber-200 flex items-center justify-center text-[#F99205]">
            <Coins className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#111C24]">KickCoins & Scratch Cards</h2>
            <p className="text-xs text-slate-500">
              10 KickCoins = ₹1. Off by default. Turning it off stops new cards and coin use while keeping existing balances safe.
            </p>
          </div>
        </div>

        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
            {form.enabled ? "Enabled" : "Off"}
          </span>
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(e) => setForm((p) => ({ ...p, enabled: e.target.checked }))}
            className="sr-only peer"
          />
          <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:bg-[#F99205] relative transition-colors after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-5" />
        </label>
      </div>

      <div className="p-6 space-y-6">
        {message && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 text-xs font-semibold flex items-center gap-2 border ${
              message.type === "success"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-rose-50 text-rose-800 border-rose-200"
            }`}
          >
            {message.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        {/* Redemption Limits */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">
              Max Redeem Percent (% of order amount)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              step={1}
              value={form.redeemPercent}
              onChange={(e) => setForm((p) => ({ ...p, redeemPercent: Number(e.target.value) }))}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-[#111C24] focus:outline-none focus:ring-2 focus:ring-amber-300"
            />
            <p className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 flex items-start gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0 text-amber-600" />
              <span>A high value can make low-profit orders lose money.</span>
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">
              Overall Max Coins Per Order (multiple of 10)
            </label>
            <input
              type="number"
              min={10}
              step={10}
              value={form.maxCoinsPerOrder}
              onChange={(e) => setForm((p) => ({ ...p, maxCoinsPerOrder: Number(e.target.value) }))}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-[#111C24] focus:outline-none focus:ring-2 focus:ring-amber-300"
            />
            <p className="text-[11px] text-slate-500">
              Equal to ₹{(form.maxCoinsPerOrder / 10).toFixed(0)} max discount per order.
            </p>
          </div>
        </div>

        {/* Expiry & Anti-cheat */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <label className="space-y-1">
            <span className="text-xs font-bold text-slate-700">Card Expiry (days)</span>
            <input
              type="number"
              min={1}
              max={365}
              value={form.cardExpiryDays}
              onChange={(e) => setForm((p) => ({ ...p, cardExpiryDays: Number(e.target.value) }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-bold text-slate-700">Coin Expiry (days)</span>
            <input
              type="number"
              min={1}
              max={3650}
              value={form.coinExpiryDays}
              onChange={(e) => setForm((p) => ({ ...p, coinExpiryDays: Number(e.target.value) }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-bold text-slate-700">1000-Coin Cap / 6 mo</span>
            <input
              type="number"
              min={0}
              max={100}
              value={form.thousandCoinLimitCount}
              onChange={(e) => setForm((p) => ({ ...p, thousandCoinLimitCount: Number(e.target.value) }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-bold text-slate-700">Anti-Cheat Window (days)</span>
            <input
              type="number"
              min={0}
              max={365}
              value={form.antiCheatWindowDays}
              onChange={(e) => setForm((p) => ({ ...p, antiCheatWindowDays: Number(e.target.value) }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </label>
        </div>

        {/* Chances */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Reward Chances (must total 100%)
            </h3>
            <span
              className={`text-xs font-bold ${
                Math.abs(chanceSum - 100) <= 0.01 ? "text-emerald-700" : "text-rose-600"
              }`}
            >
              Total: {chanceSum.toFixed(1)}%
            </span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { key: "lowPct", label: "Up to 30% of max" },
              { key: "midPct", label: "31%–60% of max" },
              { key: "highPct", label: "61%–99% of max" },
              { key: "maxPct", label: "Exact maximum" },
            ].map((item) => (
              <label key={item.key} className="space-y-1 bg-slate-50 border border-slate-200 rounded-xl p-3">
                <span className="text-[11px] font-semibold text-slate-600 block">{item.label}</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.1}
                    value={(form.chances as any)[item.key]}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        chances: { ...p.chances, [item.key]: Number(e.target.value) },
                      }))
                    }
                    className="w-full bg-white rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-semibold"
                  />
                  <span className="text-xs text-slate-500">%</span>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Ranges */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Order Amount Ranges & Coin Bounds
          </h3>
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="text-left px-3 py-2 font-bold">Min Order (₹)</th>
                  <th className="text-left px-3 py-2 font-bold">Max Order (₹, blank = +)</th>
                  <th className="text-left px-3 py-2 font-bold">Min Coins</th>
                  <th className="text-left px-3 py-2 font-bold">Max Coins</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {form.tiers.map((tier, idx) => (
                  <tr key={idx}>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={1}
                        value={tier.minOrderRupees}
                        onChange={(e) => handleTierChange(idx, "minOrderRupees", e.target.value)}
                        className="w-24 rounded-lg border border-slate-200 px-2 py-1"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        placeholder="No limit"
                        value={tier.maxOrderRupees ?? ""}
                        onChange={(e) => handleTierChange(idx, "maxOrderRupees", e.target.value)}
                        className="w-28 rounded-lg border border-slate-200 px-2 py-1"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={10}
                        step={10}
                        value={tier.minCoins}
                        onChange={(e) => handleTierChange(idx, "minCoins", e.target.value)}
                        className="w-24 rounded-lg border border-slate-200 px-2 py-1"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min={10}
                        step={10}
                        value={tier.maxCoins}
                        onChange={(e) => handleTierChange(idx, "maxCoins", e.target.value)}
                        className="w-24 rounded-lg border border-slate-200 px-2 py-1"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
          <p className="text-[11px] text-slate-500">
            {form.launchedAt
              ? `Launched: ${new Date(form.launchedAt).toLocaleDateString("en-IN")}`
              : "Not launched yet — no cards issued for past orders."}
          </p>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F99205] hover:bg-[#E08304] disabled:opacity-60 text-white px-5 py-2.5 text-xs font-bold shadow-xs transition-colors"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save KickCoins Settings
          </button>
        </div>
      </div>
    </div>
  );
}

