"use client";

import { useCallback, useEffect, useState } from "react";
import { Coins, Loader2, MinusCircle, PlusCircle } from "lucide-react";
import { AdminKickCoinsService } from "@/services/adminKickcoinsService";

export default function CustomerKickCoinsCard({ customerId }: { customerId: string }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"add" | "remove">("add");
  const [amount, setAmount] = useState("100");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await AdminKickCoinsService.getCustomerKickCoins(customerId);
      setData(res);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(amount);
    if (!Number.isInteger(n) || n <= 0 || n % 10 !== 0) {
      setFeedback({ type: "err", text: "Enter a positive multiple of 10." });
      return;
    }
    if (reason.trim().length < 3) {
      setFeedback({ type: "err", text: "Please enter a reason for the audit log." });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await AdminKickCoinsService.adjustCustomerCoins(
        customerId,
        mode === "add" ? n : -n,
        reason.trim(),
      );
      setFeedback({ type: "ok", text: res.message || "Balance updated." });
      setReason("");
      await load();
    } catch (err: any) {
      setFeedback({
        type: "err",
        text: err?.response?.data?.message || "Failed to adjust KickCoins.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-[#EFE7DA] p-5 text-xs text-slate-500 flex items-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-[#F99205]" /> Loading KickCoins...
      </div>
    );
  }

  const summary = data?.summary;
  const cards = data?.cards || [];
  const history = data?.history || [];

  return (
    <div className="bg-white rounded-2xl border border-[#EFE7DA] overflow-hidden">
      <div className="px-5 py-4 border-b border-[#EFE7DA] bg-[#FFFBF5] flex items-center gap-2.5">
        <Coins className="h-4 w-4 text-[#F99205]" />
        <h3 className="text-sm font-bold text-[#111C24]">KickCoins Wallet & Scratch Cards</h3>
      </div>

      <div className="p-5 space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
            <span className="text-amber-700 font-semibold block">Usable</span>
            <span className="text-base font-extrabold text-[#111C24]">
              {summary?.usableCoins ?? 0}
            </span>
            <span className="text-[11px] text-slate-500 block">₹{summary?.usableRupees ?? 0}</span>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <span className="text-slate-600 font-semibold block">Pending</span>
            <span className="text-base font-extrabold text-[#111C24]">
              {summary?.pendingCoins ?? 0}
            </span>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <span className="text-slate-600 font-semibold block">Locked</span>
            <span className="text-base font-extrabold text-[#111C24]">
              {summary?.lockedCoins ?? 0}
            </span>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <span className="text-slate-600 font-semibold block">Scratch Cards</span>
            <span className="text-base font-extrabold text-[#111C24]">{cards.length}</span>
          </div>
        </div>

        <form onSubmit={handleAdjust} className="space-y-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMode("add")}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border ${
                mode === "add"
                  ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                  : "bg-white text-slate-600 border-slate-200"
              }`}
            >
              <PlusCircle className="h-3.5 w-3.5" /> Add Coins
            </button>
            <button
              type="button"
              onClick={() => setMode("remove")}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border ${
                mode === "remove"
                  ? "bg-rose-50 text-rose-800 border-rose-300"
                  : "bg-white text-slate-600 border-slate-200"
              }`}
            >
              <MinusCircle className="h-3.5 w-3.5" /> Remove Coins
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="number"
              step={10}
              min={10}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Coins (mult of 10)"
              className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Required reason for audit log"
              className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-[#111C24] text-white px-4 py-2 text-xs font-bold hover:bg-slate-800 disabled:opacity-50"
          >
            {submitting ? "Updating..." : mode === "add" ? "Add Coins" : "Remove Coins"}
          </button>
          {feedback && (
            <p className={`text-xs font-semibold ${feedback.type === "ok" ? "text-emerald-700" : "text-rose-600"}`}>
              {feedback.text}
            </p>
          )}
        </form>

        {history.length > 0 && (
          <div className="border-t border-slate-100 pt-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
              Recent Activity
            </p>
            <ul className="divide-y divide-slate-100 text-xs max-h-48 overflow-y-auto">
              {history.slice(0, 12).map((h: any) => (
                <li key={h.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-700 truncate">{h.note || h.type}</p>
                    <p className="text-[10px] text-slate-400">
                      {new Date(h.createdAt).toLocaleString("en-IN")}
                    </p>
                  </div>
                  <span
                    className={`font-bold shrink-0 ${
                      h.coinsDelta > 0
                        ? "text-emerald-700"
                        : h.coinsDelta < 0
                          ? "text-rose-600"
                          : "text-slate-500"
                    }`}
                  >
                    {h.coinsDelta > 0 ? `+${h.coinsDelta}` : h.coinsDelta}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

