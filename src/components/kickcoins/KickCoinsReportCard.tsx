"use client";

import { useEffect, useState } from "react";
import { Coins, Loader2 } from "lucide-react";
import {
  AdminKickCoinsService,
  KickCoinsReportData,
} from "@/services/adminKickcoinsService";

export default function KickCoinsReportCard() {
  const [report, setReport] = useState<KickCoinsReportData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    AdminKickCoinsService.getReport()
      .then(setReport)
      .catch(() => setReport(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-[#EFE7DA] p-5 text-xs text-slate-500 flex items-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-[#F99205]" /> Loading KickCoins report...
      </div>
    );
  }

  if (!report) return null;

  const cards = [
    { label: "Coins Given", coins: report.totalGivenCoins, rs: report.totalGivenRupees },
    { label: "Pending / Locked", coins: report.pendingCoins + report.lockedCoins, rs: report.pendingRupees + report.lockedRupees },
    { label: "Usable Now", coins: report.usableCoins, rs: report.usableRupees },
    { label: "Coins Used", coins: report.usedCoins, rs: report.usedRupees },
    { label: "Expired", coins: report.expiredCoins, rs: report.expiredRupees },
    { label: "Active Liability", coins: report.pendingCoins + report.lockedCoins + report.usableCoins, rs: report.liabilityRupees },
  ];

  return (
    <div className="bg-white rounded-2xl border border-[#EFE7DA] p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Coins className="h-5 w-5 text-[#F99205]" />
          <div>
            <h2 className="text-base font-bold text-[#111C24]">KickCoins Report</h2>
            <p className="text-xs text-slate-500">
              {report.enabled ? "Program Active" : "Program Off"} · {report.unscratchedCardsCount} unscratched card(s) · {report.expiredCardsCount} expired card(s)
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl bg-[#FFFBF5] border border-[#EFE7DA] p-3">
            <span className="text-[11px] font-semibold text-slate-500 block">{c.label}</span>
            <span className="text-lg font-extrabold text-[#111C24] block">
              {c.coins.toLocaleString("en-IN")}
            </span>
            <span className="text-[11px] font-bold text-[#F99205]">
              ₹{c.rs.toLocaleString("en-IN")}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

