"use client";

import React, { useState, useEffect, use } from "react";
import {
  ArrowLeft,
  Printer,
  Download,
  Truck,
  CheckCircle2,
  Clock,
  Package,
  MapPin,
  CreditCard,
  User,
  Phone,
  Mail,
  Copy,
  Check,
  AlertCircle,
  AlertTriangle,
  RotateCcw,
  FileText,
  PackageCheck,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  XCircle,
  Loader2,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import {
  AdminOrderDetail,
  OrderStatus,
  PaymentStatus,
  formatAddress,
} from "@/types/admin-order";
import { AdminOrderService } from "@/services/adminOrderService";
import { AdminShippingService } from "@/services/adminShippingService";
import UpdateOrderStatusModal from "@/components/orders/UpdateOrderStatusModal";
import CancelOrderModal from "@/components/orders/CancelOrderModal";
import ProcessRefundModal from "@/components/orders/ProcessRefundModal";
import OrderInvoiceModal from "@/components/orders/OrderInvoiceModal";
import PackingSlipModal from "@/components/orders/PackingSlipModal";

const TIMELINE_STEPS: { status: OrderStatus; label: string; desc: string }[] = [
  { status: "PLACED", label: "Placed", desc: "Order received" },
  { status: "PROCESSING", label: "Processing", desc: "Warehouse picking" },
  { status: "PACKED", label: "Packed", desc: "Boxed & labelled" },
  { status: "SHIPPED", label: "Shipped", desc: "With courier partner" },
  { status: "OUT_FOR_DELIVERY", label: "Out For Delivery", desc: "Agent out" },
  { status: "DELIVERED", label: "Delivered", desc: "Handed to customer" },
];

export default function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const orderIdOrNumber = resolvedParams.id;

  const [order, setOrder] = useState<AdminOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modals
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isRefundModalOpen, setIsRefundModalOpen] = useState(false);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [isSlipModalOpen, setIsSlipModalOpen] = useState(false);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedAwb, setCopiedAwb] = useState(false);
  const [copiedTxn, setCopiedTxn] = useState(false);

  // Return / QC / COD Refund action state
  const [returnActionLoading, setReturnActionLoading] = useState(false);
  const [qcNotesInput, setQcNotesInput] = useState("");
  const [restockOnQc, setRestockOnQc] = useState(true);
  const [codRefundRef, setCodRefundRef] = useState("");
  const [codRefundNotes, setCodRefundNotes] = useState("");

  // Manual Delhivery push state
  const [isBooking, setIsBooking] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [isRetryingCancel, setIsRetryingCancel] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const fetchOrder = async () => {
    setLoading(true);
    setError(null);
    setBookingError(null);
    try {
      const res = await AdminOrderService.getOrderById(orderIdOrNumber);
      if (res?.data) {
        setOrder(res.data);
      }
    } catch (err) {
      setError(AdminOrderService.extractErrorMessage(err, "Failed to load order details"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (orderIdOrNumber) {
      fetchOrder();
    }
  }, [orderIdOrNumber]);

  const copyToClipboard = (text: string, type: "awb" | "txn") => {
    navigator.clipboard?.writeText(text);
    if (type === "awb") {
      setCopiedAwb(true);
      showToast("AWB tracking code copied to clipboard!");
      setTimeout(() => setCopiedAwb(false), 2000);
    } else {
      setCopiedTxn(true);
      showToast("Transaction ID copied to clipboard!");
      setTimeout(() => setCopiedTxn(false), 2000);
    }
  };

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case "DELIVERED":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "SHIPPED":
      case "OUT_FOR_DELIVERY":
        return "bg-indigo-50 text-indigo-700 border-indigo-200";
      case "PROCESSING":
      case "PACKED":
        return "bg-amber-50 text-amber-700 border-amber-200";
      case "PLACED":
      case "PENDING":
        return "bg-orange-50 text-orange-700 border-orange-200";
      case "CANCELLED":
        return "bg-rose-50 text-rose-700 border-rose-200";
      case "RETURN_INITIATED":
      case "RETURNED":
        return "bg-purple-50 text-purple-700 border-purple-200";
      case "RTO_INITIATED":
      case "RTO_IN_TRANSIT":
        return "bg-amber-50 text-amber-800 border-amber-300";
      case "RTO_DELIVERED":
        return "bg-purple-50 text-purple-800 border-purple-300";
      default:
        return "bg-slate-50 text-slate-700 border-slate-200";
    }
  };

  const getStepIndex = (currentStatus: OrderStatus) => {
    const map: Record<string, number> = {
      PENDING: 0,
      PLACED: 0,
      PROCESSING: 1,
      PACKED: 2,
      SHIPPED: 3,
      OUT_FOR_DELIVERY: 4,
      DELIVERED: 5,
    };
    return map[currentStatus] ?? -1;
  };

  if (loading) {
    return (
      <div className="space-y-6 w-full min-w-0 pb-16">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/dashboard/orders"
            className="clay-button flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 transition"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="space-y-1">
            <div className="h-6 w-48 bg-slate-200 animate-pulse rounded-lg" />
            <div className="h-3 w-32 bg-slate-100 animate-pulse rounded" />
          </div>
        </div>
        <div className="clay-card p-12 flex flex-col items-center justify-center space-y-3 text-slate-400">
          <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
          <p className="text-xs font-semibold">Loading complete order details...</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="space-y-6 w-full min-w-0 pb-16">
        <Link
          href="/admin/dashboard/orders"
          className="clay-button inline-flex items-center gap-2 px-3 py-2 text-xs font-bold text-slate-700 hover:text-orange-600 transition"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to All Orders</span>
        </Link>
        <div className="clay-card p-8 bg-rose-50 border border-rose-200 rounded-3xl space-y-3 text-center">
          <AlertCircle className="h-10 w-10 text-rose-500 mx-auto" />
          <h3 className="font-fraunces text-lg font-bold text-rose-900">
            Order Not Found
          </h3>
          <p className="text-xs text-rose-700 max-w-md mx-auto">
            {error || `Unable to locate order #${orderIdOrNumber}. Please check the Order ID or UUID.`}
          </p>
          <button
            onClick={fetchOrder}
            className="clay-btn-orange px-5 py-2 text-xs font-bold text-white inline-flex items-center gap-2 mx-auto"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Retry Loading</span>
          </button>
        </div>
      </div>
    );
  }

  const currentStepIdx = getStepIndex(order.orderStatus);
  const isCancelled = order.orderStatus === "CANCELLED";
  const isDelivered = order.orderStatus === "DELIVERED";
  const isReturned = order.orderStatus === "RETURNED" || order.orderStatus === "RETURN_INITIATED";
  const isRtoDelivered = order.orderStatus === "RTO_DELIVERED";
  const cancelInProgress =
    order.cancellationState === "PENDING_COURIER_CANCEL" ||
    order.cancellationState === "CANCELLATION_STARTED";
  const canAdminCancel =
    !isCancelled && !isDelivered && !isReturned && !isRtoDelivered && !cancelInProgress;
  const isUnpaidOnlinePending =
    order.orderStatus === "PENDING" &&
    String(order.paymentMethod || "").toUpperCase() !== "COD";
  const canBook =
    !order.trackingNumber &&
    !isCancelled &&
    !isDelivered &&
    !cancelInProgress &&
    !isRtoDelivered;

  const handleRetryCancellation = async () => {
    setIsRetryingCancel(true);
    try {
      const res = await AdminOrderService.retryCancellation(order.id);
      showToast(res.message || "Retry completed.");
      await fetchOrder();
    } catch (err) {
      showToast(
        AdminOrderService.extractErrorMessage(err, "Failed to retry cancellation")
      );
    } finally {
      setIsRetryingCancel(false);
    }
  };

  const handleBookShipment = async () => {
    setIsBooking(true);
    setBookingError(null);
    try {
      const res = await AdminShippingService.bookShipment(order.id);
      const awb = res?.data?.trackingNumber;
      showToast(
        awb
          ? `Delhivery shipment booked! AWB: ${awb}`
          : res?.message || "Order pushed to Delhivery successfully."
      );
      await fetchOrder();
    } catch (err) {
      const msg = AdminShippingService.extractErrorMessage(
        err,
        "Failed to book Delhivery shipment"
      );
      setBookingError(msg);
      showToast(msg);
    } finally {
      setIsBooking(false);
    }
  };
  const customer = order.user || order.customer;
  const address = order.address || order.shippingAddress;
  const latestPayment = order.payments && order.payments.length > 0 ? order.payments[0] : null;

  return (
    <div className="space-y-4 sm:space-y-6 w-full min-w-0 pb-20">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl bg-[#2A241E] text-white px-5 py-3 text-xs font-semibold shadow-2xl animate-fade-in border border-slate-700/50">
          <Check className="h-4 w-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/80">
        <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
          <Link
            href="/admin/dashboard/orders"
            className="clay-button flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 transition shrink-0"
            title="Back to Orders"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-fraunces text-xl sm:text-2xl font-bold tracking-tight text-[#2A241E] truncate">
                Order #{order.orderNumber}
              </h1>
              <span
                className={`px-2.5 py-0.5 text-[10px] font-black rounded-full uppercase border shrink-0 ${getStatusBadge(
                  order.orderStatus
                )}`}
              >
                {order.orderStatus}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Placed on{" "}
              {new Date(order.createdAt).toLocaleDateString("en-IN", {
                weekday: "short",
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>
        </div>

        {/* Top Action Buttons */}
        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap shrink-0">
          {/* Packing Slip */}
          <button
            onClick={() => setIsSlipModalOpen(true)}
            className="clay-button inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 hover:text-indigo-600 transition"
            title="Print Warehouse Packing Slip"
          >
            <PackageCheck className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Packing Slip</span>
          </button>

          {/* GST Invoice */}
          <button
            onClick={() => setIsInvoiceModalOpen(true)}
            className="clay-button inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 hover:text-emerald-600 transition"
            title="View GST Tax Invoice"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Tax Invoice</span>
          </button>

          {/* Update Status */}
          <button
            onClick={() => setIsStatusModalOpen(true)}
            className="clay-btn-orange inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white transition"
          >
            <Truck className="h-3.5 w-3.5" />
            <span>Update Status</span>
          </button>

          {/* Cancel Order (blocked after DELIVERED / RETURNED / RTO_DELIVERED / CANCELLED) */}
          {canAdminCancel && (
            <button
              onClick={() => setIsCancelModalOpen(true)}
              className="clay-button inline-flex items-center gap-1 px-2.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 transition"
              title="Cancel Order"
            >
              <XCircle className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Cancel</span>
            </button>
          )}

          {/* Safe Retry Courier Cancel button */}
          {order.canRetryCancellation && (
            <button
              onClick={handleRetryCancellation}
              disabled={isRetryingCancel}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-xs font-bold text-white transition disabled:opacity-50"
            >
              {isRetryingCancel ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>Retry Cancel</span>
            </button>
          )}

          {/* Refund Button (paid online and not refunded yet) */}
          {order.paymentStatus === "COMPLETED" && order.paymentMethod !== "COD" && (
            <button
              onClick={() => setIsRefundModalOpen(true)}
              className="clay-button inline-flex items-center gap-1 px-2.5 py-2 text-xs font-bold text-indigo-600 hover:bg-indigo-50 transition"
              title="Process Full or Partial Refund"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Refund</span>
            </button>
          )}
        </div>
      </div>

      {/* Cancellation In Progress / Courier Failure Banner */}
      {(cancelInProgress ||
        order.courierCancelStatus === "FAILED" ||
        order.courierCancelStatus === "MANUAL_REQUIRED" ||
        order.hasFailedRefund) && (
        <div
          role="alert"
          className={`clay-card p-4 border rounded-2xl flex flex-wrap items-start justify-between gap-3 text-xs ${
            order.courierCancelStatus === "FAILED" || order.hasFailedRefund
              ? "bg-rose-50 border-rose-300 text-rose-900"
              : "bg-amber-50 border-amber-300 text-amber-950"
          }`}
        >
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-amber-600" />
            <div className="space-y-1 min-w-0">
              <p className="font-bold text-sm">
                {order.cancellationState === "PENDING_COURIER_CANCEL"
                  ? "Cancellation pending courier confirmation"
                  : order.cancellationState === "CANCELLATION_STARTED"
                    ? "Cancellation started (awaiting parcel return / RTO)"
                    : order.hasFailedRefund
                      ? "Refund failed — retry needed"
                      : "Courier cancellation needs attention"}
              </p>
              <p>
                {order.cancellationState === "PENDING_COURIER_CANCEL"
                  ? "Order is NOT cancelled, stock is NOT restored, and no refund has been sent yet. Booking/packing/pickup are blocked."
                  : order.cancellationState === "CANCELLATION_STARTED"
                    ? "Refund and stock restoration wait until RTO_DELIVERED."
                    : null}
              </p>
              {order.courierCancelStatus && (
                <p className="font-mono text-[11px]">
                  Courier cancel status: <strong>{order.courierCancelStatus}</strong>
                  {typeof order.courierCancelAttempts === "number"
                    ? ` · Attempts: ${order.courierCancelAttempts}`
                    : ""}
                </p>
              )}
              {order.courierCancelError && (
                <p className="text-rose-700 break-words">
                  Courier error: {order.courierCancelError}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {order.canRetryCancellation && (
              <button
                type="button"
                onClick={handleRetryCancellation}
                disabled={isRetryingCancel}
                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs cursor-pointer disabled:opacity-50"
              >
                {isRetryingCancel ? "Retrying..." : "Retry Courier Cancel"}
              </button>
            )}
            {order.canRetryRefund && (
              <button
                type="button"
                onClick={() => setIsRefundModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer"
              >
                Retry Refund
              </button>
            )}
          </div>
        </div>
      )}

      {/* Cancellation Banner (if cancelled) */}
      {isCancelled && (
        <div className="clay-card p-4 bg-rose-50/80 border border-rose-200/90 rounded-2xl flex items-start gap-3 text-xs text-rose-800">
          <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold text-sm text-rose-900">
              Order Cancelled
              {order.cancelledAt && (
                <span className="font-normal text-xs text-rose-700 ml-2">
                  on {new Date(order.cancelledAt).toLocaleString("en-IN")}
                </span>
              )}
            </p>
            <p className="text-slate-700">
              <span className="font-bold">Reason:</span> {order.cancelReason || "Cancelled by admin"}
            </p>
            {order.cancelReasonOther && (
              <p className="text-slate-600 italic">“{order.cancelReasonOther}”</p>
            )}
            <p className="text-[11px] text-emerald-700 font-bold pt-0.5 flex items-center gap-1">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              Item inventory stock restored to warehouse database.
            </p>
          </div>
        </div>
      )}

      {/* Fulfillment Stepper Tracker */}
      <div className="clay-card p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-fraunces text-sm sm:text-base font-bold text-[#2A241E]">
            Fulfillment Lifecycle Timeline
          </h2>
          <button
            onClick={() => setIsStatusModalOpen(true)}
            className="text-xs font-bold text-orange-600 hover:underline flex items-center gap-1"
          >
            <span>Change Milestone</span>
            <ChevronRight className="h-3 w-3" />
          </button>
        </div>

        {/* Stepper Progress Visual */}
        {isCancelled ? (
          <div className="py-2 text-center text-xs font-semibold text-rose-600">
            Lifecycle terminated due to cancellation.
          </div>
        ) : (
          <div className="relative pt-2 pb-1">
            <div className="overflow-x-auto no-scrollbar">
              <div className="flex items-center justify-between min-w-[580px] relative">
                {/* Connecting background track */}
                <div className="absolute top-4 left-6 right-6 h-1 bg-slate-200 -z-0" />
                {/* Active progress fill */}
                <div
                  className="absolute top-4 left-6 h-1 bg-orange-500 transition-all duration-500 -z-0"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, (currentStepIdx / (TIMELINE_STEPS.length - 1)) * 100)
                    )}%`,
                  }}
                />

                {TIMELINE_STEPS.map((step, idx) => {
                  const isDone = currentStepIdx > idx || (currentStepIdx === idx && idx === TIMELINE_STEPS.length - 1);
                  const isCurrent = currentStepIdx === idx && idx !== TIMELINE_STEPS.length - 1;

                  return (
                    <div
                      key={step.status}
                      className="flex flex-col items-center relative z-10 space-y-1.5"
                    >
                      <div
                        className={`h-8 w-8 rounded-full flex items-center justify-center font-bold text-xs transition shadow-sm ${
                          isDone
                            ? "bg-emerald-600 text-white"
                            : isCurrent
                            ? "bg-orange-500 text-white ring-4 ring-orange-100"
                            : "bg-white text-slate-400 border border-slate-300"
                        }`}
                      >
                        {isDone ? (
                          <Check className="h-4 w-4 stroke-[3]" />
                        ) : (
                          <span>{idx + 1}</span>
                        )}
                      </div>
                      <div className="text-center">
                        <p
                          className={`text-xs font-bold ${
                            isCurrent || isDone ? "text-slate-900" : "text-slate-400"
                          }`}
                        >
                          {step.label}
                        </p>
                        <p className="text-[10px] text-slate-400">{step.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Main 2-Column Details Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
        {/* Left 8 Cols: Ordered Items & Invoicing */}
        <div className="lg:col-span-8 space-y-4 sm:space-y-6">
          {/* Ordered Line Items Card */}
          <div className="clay-card p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-orange-500" />
                <h2 className="font-fraunces text-sm sm:text-base font-bold text-[#2A241E]">
                  Ordered Items ({order.items?.length || 0})
                </h2>
              </div>
              <span className="text-xs font-bold text-slate-500">
                {order.itemsCount || order.items?.reduce((s, i) => s + i.quantity, 0) || 0} Total Units
              </span>
            </div>

            {/* Line items list */}
            <div className="divide-y divide-slate-100">
              {order.items && order.items.length > 0 ? (
                order.items.map((item) => (
                  <div
                    key={item.id}
                    className="py-3.5 flex items-center justify-between gap-3 min-w-0"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {item.productImage ? (
                        <img
                          src={item.productImage}
                          alt={item.productName}
                          className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl object-cover border border-slate-200/80 shrink-0 bg-slate-50"
                        />
                      ) : (
                        <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl border border-slate-200/80 shrink-0 bg-orange-50 text-orange-600 flex items-center justify-center font-bold">
                          <Package className="h-6 w-6" />
                        </div>
                      )}

                      <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm font-bold text-slate-800 truncate">
                          {item.productName}
                        </h3>
                        {item.variantName && (
                          <p className="text-[11px] text-slate-500 font-medium truncate">
                            Variant: {item.variantName}
                          </p>
                        )}
                        {(item.shippingWeightKg || item.shippingLengthCm) && (
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            {item.shippingWeightKg && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-orange-50 text-[10px] font-bold text-[#FF7A00] border border-orange-200/60">
                                {item.shippingWeightKg} kg
                              </span>
                            )}
                            {item.shippingLengthCm && item.shippingBreadthCm && item.shippingHeightCm && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-mono text-slate-600 border border-slate-200">
                                {item.shippingLengthCm}×{item.shippingBreadthCm}×{item.shippingHeightCm} cm
                              </span>
                            )}
                          </div>
                        )}
                        <p className="text-[10px] text-slate-400 font-mono">
                          ID: {item.productId.substring(0, 8)}...
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-xs sm:text-sm font-extrabold text-[#2A241E]">
                        ₹{item.totalPrice.toLocaleString("en-IN")}
                      </p>
                      <p className="text-[10.5px] text-slate-400 font-medium">
                        ₹{item.price.toLocaleString("en-IN")} × {item.quantity}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="py-6 text-center text-xs text-slate-400">
                  No line items found.
                </div>
              )}
            </div>

            {/* Financial Breakdown Card */}
            <div className="clay-inset p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-semibold text-slate-800">
                  ₹{order.subtotal.toLocaleString("en-IN")}
                </span>
              </div>

              {order.discount !== undefined && order.discount > 0 && (
                <div className="flex items-center justify-between text-emerald-600">
                  <span>
                    {(order as any).couponCode
                      ? `Coupon (${(order as any).couponCode})`
                      : "Promo / Coupon Discount"}
                  </span>
                  <span className="font-bold">-₹{order.discount.toLocaleString("en-IN")}</span>
                </div>
              )}

              <div className="flex items-center justify-between text-slate-600">
                <span>Delivery & Shipping Fee</span>
                <span className="font-semibold text-slate-800">
                  {order.deliveryFee > 0 ? `₹${order.deliveryFee.toLocaleString("en-IN")}` : "FREE"}
                </span>
              </div>

              <div className="flex items-center justify-between text-slate-500 text-[11px]">
                <span>Applicable GST ({order.gstPercentage || 18}% included)</span>
                <span>
                  ₹{(
                    order.gstAmount && order.gstAmount > 0
                      ? order.gstAmount
                      : (order.subtotal * (order.gstPercentage || 18)) / (100 + (order.gstPercentage || 18))
                  ).toFixed(2)}
                </span>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-sm sm:text-base font-black text-[#2A241E]">
                <span>Grand Total Amount</span>
                <span className="text-orange-600 font-fraunces">
                  ₹{order.grandTotal.toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            {/* Customer Notes / Delivery Instructions */}
            {order.notes && (
              <div className="clay-inset p-3 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase font-mono-eyebrow">
                  Customer Delivery Instructions / Order Notes
                </span>
                <p className="text-xs text-slate-700 italic">“{order.notes}”</p>
              </div>
            )}
          </div>

          {/* Courier & Shipping Logistics Card */}
          <div className="clay-card p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-indigo-500" />
                <h2 className="font-fraunces text-sm sm:text-base font-bold text-[#2A241E]">
                  Courier & Dispatch Logistics
                </h2>
              </div>
              <div className="flex items-center gap-2.5">
                {canBook && (
                  <button
                    type="button"
                    disabled={isBooking || isUnpaidOnlinePending}
                    onClick={handleBookShipment}
                    title={
                      isUnpaidOnlinePending
                        ? "Online payment must complete before pushing to Delhivery"
                        : "Push this order to Delhivery and generate AWB"
                    }
                    className="clay-btn-orange inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white transition disabled:opacity-50 cursor-pointer"
                  >
                    {isBooking ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    <span>{isBooking ? "Pushing to Delhivery..." : "Push to Delhivery"}</span>
                  </button>
                )}
                <button
                  onClick={() => setIsStatusModalOpen(true)}
                  className="text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
                >
                  Edit Tracking
                </button>
              </div>
            </div>

            {bookingError && (
              <div className="flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
                <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Delhivery booking failed</p>
                  <p className="text-rose-700 mt-0.5">{bookingError}</p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="space-y-1">
                <span className="text-[10.5px] font-bold text-slate-400 uppercase font-mono-eyebrow">
                  Courier Partner
                </span>
                <p className="font-bold text-slate-800 text-sm">
                  {order.courierPartner || "Not Assigned"}
                </p>
              </div>

              <div className="space-y-1">
                <span className="text-[10.5px] font-bold text-slate-400 uppercase font-mono-eyebrow">
                  Tracking Number / AWB
                </span>
                {order.trackingNumber ? (
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-800 text-xs">
                      {order.trackingNumber}
                    </span>
                    <button
                      onClick={() => copyToClipboard(order.trackingNumber!, "awb")}
                      className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                      title="Copy AWB code"
                    >
                      {copiedAwb ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                ) : (
                  <p className="text-slate-400 italic">Pending dispatch</p>
                )}
              </div>

              <div className="space-y-1">
                <span className="text-[10.5px] font-bold text-slate-400 uppercase font-mono-eyebrow">
                  Estimated Delivery
                </span>
                <p className="font-bold text-slate-800">
                  {order.estimatedDelivery
                    ? new Date(order.estimatedDelivery).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "Standard 2-4 business days"}
                </p>
              </div>
            </div>

            {/* Shipping & Package Dimensions Details */}
            <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50/70 p-3.5 rounded-2xl border border-slate-200/70">
              <div className="space-y-0.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase font-mono-eyebrow">
                  Total Package Weight
                </span>
                <p className="font-bold text-slate-800 text-xs sm:text-sm">
                  {order.packageDetails?.totalWeightKg
                    ? `${order.packageDetails.totalWeightKg} kg`
                    : "Not Calculated"}
                </p>
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase font-mono-eyebrow">
                  Package Dimensions (L × B × H)
                </span>
                <p className="font-bold text-slate-800 text-xs sm:text-sm font-mono">
                  {order.packageDetails?.lengthCm && order.packageDetails?.breadthCm && order.packageDetails?.heightCm
                    ? `${order.packageDetails.lengthCm} × ${order.packageDetails.breadthCm} × ${order.packageDetails.heightCm} cm`
                    : "Not Set"}
                </p>
              </div>

              <div className="space-y-0.5">
                <span className="text-[10px] font-bold text-slate-400 uppercase font-mono-eyebrow">
                  Courier Reference
                </span>
                <p className="font-bold text-slate-800 text-xs truncate">
                  {order.shiprocketOrderId ? `ID: #${order.shiprocketOrderId}` : "Pending Creation"}
                </p>
              </div>
            </div>
          </div>

          {/* Returns, Quality Check (QC) & Refund Ledger */}
          {((order.returns && order.returns.length > 0) || (order.refundAudits && order.refundAudits.length > 0)) && (
            <div className="clay-card p-4 sm:p-6 space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <RotateCcw className="h-4 w-4 text-purple-600" />
                  <h2 className="font-fraunces text-sm sm:text-base font-bold text-[#2A241E]">
                    Returns, Quality Check (QC) & Refund Flow
                  </h2>
                </div>
              </div>

              {order.returns && order.returns.map((ret: any) => {
                const canConfirmReceived = ["INITIATED", "PICKUP_SCHEDULED", "PICKED_UP", "IN_TRANSIT"].includes(ret.status);
                const canProcessQc = ret.status === "RETURN_RECEIVED" && (!ret.qcStatus || ret.qcStatus === "PENDING");
                const canConfirmCodRefund =
                  order.paymentMethod === "COD" &&
                  ["RETURN_RECEIVED", "COD_REFUND_PENDING"].includes(ret.status) &&
                  order.orderStatus !== "RETURNED";

                return (
                  <div key={ret.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-slate-900">Return #{ret.id.slice(0, 8)}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-purple-50 text-purple-700 border border-purple-200">
                            {ret.status}
                          </span>
                          {ret.qcStatus && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                                ret.qcStatus === "PASSED"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : ret.qcStatus === "FAILED"
                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                  : "bg-amber-50 text-amber-700 border-amber-200"
                              }`}
                            >
                              QC: {ret.qcStatus}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Requested {new Date(ret.createdAt).toLocaleString("en-IN")}
                          {ret.returnAwb && ` • Return AWB: ${ret.returnAwb}`}
                        </p>
                      </div>
                    </div>

                    {Array.isArray(ret.items) && ret.items.length > 0 && (
                      <div className="space-y-1 bg-white p-3 rounded-xl border border-slate-200/60">
                        <span className="text-[10px] font-bold uppercase text-slate-400">Returned Items & Reasons</span>
                        {ret.items.map((ri: any) => (
                          <div key={ri.id} className="flex items-center justify-between text-[11px] text-slate-700">
                            <span>Reason: <strong className="uppercase">{ri.reason}</strong>{ri.reasonOther ? ` — ${ri.reasonOther}` : ""}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {ret.qcNotes && (
                      <p className="text-[11px] text-slate-600 bg-white p-2.5 rounded-xl border border-slate-200/60">
                        <strong>QC Notes:</strong> {ret.qcNotes}
                      </p>
                    )}

                    {canConfirmReceived && (
                      <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-amber-50 border border-amber-200">
                        <span className="text-amber-900 font-semibold">
                          Mark returned parcel as physically received at warehouse to unlock Quality Check.
                        </span>
                        <button
                          type="button"
                          disabled={returnActionLoading}
                          onClick={async () => {
                            setReturnActionLoading(true);
                            try {
                              const res = await AdminOrderService.confirmReturnReceived(ret.id);
                              showToast(res.message || "Return marked as received at warehouse.");
                              fetchOrder();
                            } catch (err) {
                              showToast(AdminOrderService.extractErrorMessage(err, "Failed to confirm receipt"));
                            } finally {
                              setReturnActionLoading(false);
                            }
                          }}
                          className="clay-btn-orange px-3.5 py-2 text-xs font-bold text-white shrink-0 disabled:opacity-60"
                        >
                          Confirm Warehouse Receipt
                        </button>
                      </div>
                    )}

                    {canProcessQc && (
                      <div className="p-3.5 rounded-xl bg-white border border-indigo-200 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800">Warehouse Quality Check (QC)</span>
                          <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={restockOnQc}
                              onChange={(e) => setRestockOnQc(e.target.checked)}
                              className="rounded text-orange-600"
                            />
                            <span>Restock inventory if PASSED</span>
                          </label>
                        </div>
                        <input
                          type="text"
                          value={qcNotesInput}
                          onChange={(e) => setQcNotesInput(e.target.value)}
                          placeholder="Enter QC inspection notes (e.g., seal intact, item verified)"
                          className="w-full rounded-xl bg-slate-50 border border-slate-200 p-2 text-xs text-slate-800"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={returnActionLoading}
                            onClick={async () => {
                              setReturnActionLoading(true);
                              try {
                                const res = await AdminOrderService.processReturnQc(ret.id, {
                                  qcStatus: "PASSED",
                                  qcNotes: qcNotesInput.trim() || undefined,
                                  restockItems: restockOnQc,
                                });
                                showToast(res.message || "QC Passed & refund initiated.");
                                setQcNotesInput("");
                                fetchOrder();
                              } catch (err) {
                                showToast(AdminOrderService.extractErrorMessage(err, "QC update failed"));
                              } finally {
                                setReturnActionLoading(false);
                              }
                            }}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs disabled:opacity-60"
                          >
                            Pass QC & Initiate Refund
                          </button>
                          <button
                            type="button"
                            disabled={returnActionLoading}
                            onClick={async () => {
                              setReturnActionLoading(true);
                              try {
                                const res = await AdminOrderService.processReturnQc(ret.id, {
                                  qcStatus: "FAILED",
                                  qcNotes: qcNotesInput.trim() || "Failed quality inspection",
                                  restockItems: false,
                                });
                                showToast(res.message || "QC Failed — return rejected.");
                                setQcNotesInput("");
                                fetchOrder();
                              } catch (err) {
                                showToast(AdminOrderService.extractErrorMessage(err, "QC update failed"));
                              } finally {
                                setReturnActionLoading(false);
                              }
                            }}
                            className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs disabled:opacity-60"
                          >
                            Fail QC (Reject Return)
                          </button>
                        </div>
                      </div>
                    )}

                    {canConfirmCodRefund && (
                      <div className="p-3.5 rounded-xl bg-white border border-purple-200 space-y-2.5">
                        <span className="font-bold text-purple-900 block">Confirm Manual COD Refund Payout</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={codRefundRef}
                            onChange={(e) => setCodRefundRef(e.target.value)}
                            placeholder="UPI / Bank UTR Reference *"
                            className="w-full rounded-xl bg-slate-50 border border-slate-200 p-2 text-xs text-slate-800"
                          />
                          <input
                            type="text"
                            value={codRefundNotes}
                            onChange={(e) => setCodRefundNotes(e.target.value)}
                            placeholder="Optional payout notes"
                            className="w-full rounded-xl bg-slate-50 border border-slate-200 p-2 text-xs text-slate-800"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={returnActionLoading || !codRefundRef.trim()}
                          onClick={async () => {
                            setReturnActionLoading(true);
                            try {
                              const res = await AdminOrderService.confirmCodRefund(order.id, {
                                amount: order.grandTotal,
                                transactionReference: codRefundRef.trim(),
                                notes: codRefundNotes.trim() || undefined,
                              });
                              showToast(res.message || "COD refund confirmed!");
                              setCodRefundRef("");
                              setCodRefundNotes("");
                              fetchOrder();
                            } catch (err) {
                              showToast(AdminOrderService.extractErrorMessage(err, "Failed to confirm COD refund"));
                            } finally {
                              setReturnActionLoading(false);
                            }
                          }}
                          className="clay-btn-orange px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
                        >
                          Mark COD Refund Completed (₹{order.grandTotal.toLocaleString("en-IN")})
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

              {order.refundAudits && order.refundAudits.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[10.5px] font-bold text-slate-400 uppercase font-mono-eyebrow">
                    Refund Audit Ledger
                  </span>
                  <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/70 bg-white">
                    {order.refundAudits.map((audit) => (
                      <div key={audit.id} className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-800">₹{audit.amount.toLocaleString("en-IN")}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                                audit.status === "FAILED"
                                  ? "bg-rose-600 text-white border-rose-600"
                                  : "bg-indigo-50 text-indigo-700 border-indigo-200"
                              }`}
                            >
                              {audit.status === "FAILED" ? "Refund failed" : audit.status}
                            </span>
                            <span className="text-[10.5px] text-slate-500">{audit.provider} • {audit.refundMethod}</span>
                          </div>
                          <p className="text-[10.5px] text-slate-500">
                            Initiated: {new Date(audit.initiatedAt).toLocaleString("en-IN")}
                            {audit.failedAt && ` • Failed: ${new Date(audit.failedAt).toLocaleString("en-IN")}`}
                            {audit.completedAt && ` • Completed: ${new Date(audit.completedAt).toLocaleString("en-IN")}`}
                            {(audit.providerRefundId || audit.transactionReference) && ` • Ref: ${audit.providerRefundId || audit.transactionReference}`}
                          </p>
                          {audit.failureReason && (
                            <p className="text-[10.5px] text-rose-600">{audit.failureReason}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right 4 Cols: Customer, Address, Payment */}
        <div className="lg:col-span-4 space-y-4 sm:space-y-6">
          {/* Pet Parent / Customer Details */}
          <div className="clay-card p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-orange-500" />
                <h3 className="font-fraunces text-xs sm:text-sm font-bold text-[#2A241E]">
                  Customer Details
                </h3>
              </div>
              {customer?.id && (
                <Link
                  href={`/admin/dashboard/customers/${customer.id}`}
                  className="text-[11px] font-bold text-indigo-600 hover:underline"
                >
                  View Profile
                </Link>
              )}
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-orange-100 text-orange-700 font-black text-sm uppercase">
                  {customer?.name ? customer.name.substring(0, 2) : "CU"}
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-bold text-slate-800 truncate">
                    {customer?.name || "Guest Customer"}
                  </h4>
                  <p className="text-[10px] font-mono text-slate-400">
                    ID: {customer?.id ? customer.id.substring(0, 10) + "..." : "Guest"}
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                {customer?.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{customer.email}</span>
                  </div>
                )}
                {customer?.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span>{customer.phone}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Delivery Address Card */}
          <div className="clay-card p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <MapPin className="h-4 w-4 text-emerald-500" />
              <h3 className="font-fraunces text-xs sm:text-sm font-bold text-[#2A241E]">
                Delivery Address
              </h3>
            </div>

            {address ? (
              <div className="text-xs text-slate-600 space-y-1 leading-relaxed">
                {address.name && <p className="font-bold text-slate-800">{address.name}</p>}
                <p>{formatAddress(address)}</p>
                {address.phone && (
                  <p className="pt-1 text-[11px] font-bold text-slate-500 font-mono">
                    Contact: {address.phone}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">No address provided</p>
            )}
          </div>

          {/* Payment Card */}
          <div className="clay-card p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-indigo-500" />
                <h3 className="font-fraunces text-xs sm:text-sm font-bold text-[#2A241E]">
                  Payment Status
                </h3>
              </div>
              <span
                className={`px-2 py-0.5 text-[9.5px] font-black rounded-md border uppercase ${
                  order.paymentStatus === "COMPLETED"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : order.paymentStatus === "REFUNDED"
                    ? "bg-purple-50 text-purple-700 border-purple-200"
                    : order.paymentStatus === "FAILED"
                    ? "bg-rose-50 text-rose-700 border-rose-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"
                }`}
              >
                {order.paymentStatus}
              </span>
            </div>

            <div className="space-y-2 text-xs text-slate-600">
              <div className="flex items-center justify-between">
                <span>Method:</span>
                <span className="font-bold text-slate-800">
                  {order.paymentMethod || "UPI / Online"}
                </span>
              </div>

              {latestPayment?.transactionId && (
                <div className="flex items-center justify-between font-mono text-[10.5px]">
                  <span>Txn ID:</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-800 font-bold truncate max-w-[140px]">
                      {latestPayment.transactionId}
                    </span>
                    <button
                      onClick={() =>
                        copyToClipboard(latestPayment.transactionId!, "txn")
                      }
                      className="p-1 text-slate-400 hover:text-slate-700"
                      title="Copy transaction ID"
                    >
                      {copiedTxn ? (
                        <Check className="h-3 w-3 text-emerald-500" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                <span>Total Paid:</span>
                <span className="font-extrabold text-slate-900 text-sm">
                  ₹{order.grandTotal.toLocaleString("en-IN")}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      {isStatusModalOpen && (
        <UpdateOrderStatusModal
          orderId={order.id}
          orderNumber={order.orderNumber}
          currentStatus={order.orderStatus}
          currentCourier={order.courierPartner}
          currentTracking={order.trackingNumber}
          currentEstimatedDelivery={order.estimatedDelivery}
          isOpen={isStatusModalOpen}
          onClose={() => setIsStatusModalOpen(false)}
          onSuccess={(updated) => {
            showToast(`Order status updated to ${updated.orderStatus}`);
            fetchOrder();
          }}
        />
      )}

      {isCancelModalOpen && (
        <CancelOrderModal
          orderId={order.id}
          orderNumber={order.orderNumber}
          currentStatus={order.orderStatus}
          paymentStatus={order.paymentStatus}
          grandTotal={order.grandTotal}
          isOpen={isCancelModalOpen}
          onClose={() => setIsCancelModalOpen(false)}
          onSuccess={(result) => {
            showToast(result.message || "Cancellation updated.");
            fetchOrder();
          }}
        />
      )}

      {isRefundModalOpen && (
        <ProcessRefundModal
          orderId={order.id}
          orderNumber={order.orderNumber}
          grandTotal={order.grandTotal}
          isOpen={isRefundModalOpen}
          onClose={() => setIsRefundModalOpen(false)}
          onSuccess={(data) => {
            showToast(`Refund of ₹${data.refundAmount} sent to Razorpay.`);
            fetchOrder();
          }}
        />
      )}

      {isInvoiceModalOpen && (
        <OrderInvoiceModal
          orderId={order.id}
          isOpen={isInvoiceModalOpen}
          onClose={() => setIsInvoiceModalOpen(false)}
        />
      )}

      {isSlipModalOpen && (
        <PackingSlipModal
          orderId={order.id}
          isOpen={isSlipModalOpen}
          onClose={() => setIsSlipModalOpen(false)}
        />
      )}
    </div>
  );
}
