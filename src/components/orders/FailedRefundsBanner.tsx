"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import AdminDashboardService from "@/services/adminDashboardService";
import { FailedRefund } from "@/types/admin-dashboard";

/** Refunds that failed and still need a person. Hidden when there are none. */
export default function FailedRefundsBanner({ refreshKey }: { refreshKey?: unknown }) {
  const [refunds, setRefunds] = useState<FailedRefund[]>([]);

  useEffect(() => {
    let active = true;
    AdminDashboardService.getFailedRefunds()
      .then((data) => {
        if (active) setRefunds(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [refreshKey]);

  if (refunds.length === 0) return null;

  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-900 flex items-start gap-3"
    >
      <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-rose-600" />
      <div className="space-y-2 min-w-0 flex-1">
        <div>
          <p className="font-bold text-sm">
            {refunds.length === 1 ? "1 refund failed" : `${refunds.length} refunds failed`}
          </p>
          <p>
            The customer has not received the money. Open the order and press Refund to try again. This notice goes
            away when Razorpay accepts the refund.
          </p>
        </div>
        <ul className="divide-y divide-rose-200 border-t border-rose-200">
          {refunds.map((refund) => (
            <li key={refund.orderId} className="py-2 break-words">
              <Link
                href={`/admin/dashboard/orders/${refund.orderId}`}
                className="font-bold underline hover:text-rose-700"
              >
                {refund.orderNumber}
              </Link>
              {` · ₹${refund.amount.toLocaleString("en-IN")}`}
              {refund.failedAt &&
                ` · ${new Date(refund.failedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`}
              {refund.reason && <span className="block text-rose-700">{refund.reason}</span>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
