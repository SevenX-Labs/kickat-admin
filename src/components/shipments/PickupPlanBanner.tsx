"use client";

import React, { useEffect, useState } from "react";
import { Truck } from "lucide-react";
import { AdminShippingService, PickupPlan } from "@/services/adminShippingService";

function describeToday(today: NonNullable<PickupPlan["today"]>): string {
  switch (today.status) {
    case "SCHEDULED":
      return `Pickup scheduled: ${today.when} · ${today.packageCount} parcel(s) · Delhivery ID ${today.pickupId}`;
    case "EXISTING":
      return "Delhivery already has an open pickup for your warehouse. Check its time in Delhivery One.";
    case "FAILED":
      return `Today's pickup request failed. It is retried automatically until the pickup time. ${today.message || ""}`;
    default:
      return "Requesting today's pickup from Delhivery...";
  }
}

/** Shows the automatic courier pickup status. Hidden when it can't be loaded. */
export default function PickupPlanBanner({ refreshKey }: { refreshKey?: unknown }) {
  const [plan, setPlan] = useState<PickupPlan | null>(null);

  useEffect(() => {
    let active = true;
    AdminShippingService.getPickupPlan()
      .then((data) => {
        if (active) setPlan(data);
      })
      .catch(() => {
        if (active) setPlan(null);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  if (!plan) return null;
  const failed = plan.today?.status === "FAILED";

  return (
    <div
      className={`clay-card p-4 rounded-2xl border flex items-start gap-3 text-xs ${
        failed ? "bg-rose-50 border-rose-200 text-rose-800" : "border-slate-200 text-slate-700"
      }`}
    >
      <Truck className="h-4 w-4 mt-0.5 shrink-0" />
      <div className="space-y-0.5 min-w-0 break-words">
        {plan.today && <p className="font-bold">{describeToday(plan.today)}</p>}
        <p>
          {plan.next
            ? `Next automatic pickup: ${plan.next}`
            : "Automatic pickup is off. Turn it on in Settings → Shipping."}
          {` · ${plan.waitingParcels} parcel(s) waiting`}
        </p>
      </div>
    </div>
  );
}
