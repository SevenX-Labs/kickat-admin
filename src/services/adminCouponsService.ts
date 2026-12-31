import { apiClient } from "./api";

export type CouponType = "PERCENT" | "FIXED";
export type CouponAudience = "EVERYONE" | "FIRST_ORDER";
export type CouponStatus =
  | "ARCHIVED"
  | "OFF"
  | "SCHEDULED"
  | "EXPIRED"
  | "LIMIT_REACHED"
  | "ACTIVE";

export interface AdminCoupon {
  id: string;
  code: string;
  title: string;
  label: string;
  type: CouponType;
  value: number;
  maxDiscountRupees: number | null;
  minOrderRupees: number;
  audience: CouponAudience;
  autoApply: boolean;
  perCustomerLimit: number | null;
  totalUsageLimit: number | null;
  usedCount: number;
  startsAt: string | null;
  endsAt: string | null;
  showInList: boolean;
  isActive: boolean;
  isArchived: boolean;
  status: CouponStatus;
  missingMaxDiscountWarning: boolean;
  totalDiscountRupees: number;
  orderCount: number;
  activeReservations: number;
  releasedCount: number;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface CouponReportSummary {
  totalCoupons: number;
  activeCoupons: number;
  totalUses: number;
  totalOrders: number;
  activeReservations: number;
  releasedCount: number;
  totalDiscountRupees: number;
}

export interface CouponPayload {
  code: string;
  title: string;
  type: CouponType;
  value: number;
  maxDiscountRupees?: number | null;
  minOrderRupees?: number;
  audience: CouponAudience;
  autoApply: boolean;
  perCustomerLimit?: number | null;
  totalUsageLimit?: number | null;
  startsAt?: string | null;
  endsAt?: string | null;
  showInList: boolean;
  isActive: boolean;
}

export const AdminCouponsService = {
  async list(params?: { search?: string; status?: string }) {
    const res = await apiClient.get<{
      success: boolean;
      data: AdminCoupon[];
      report: CouponReportSummary;
    }>("/admin/coupons", { params });
    return res.data;
  },

  async getReport() {
    const res = await apiClient.get<{
      success: boolean;
      data: {
        summary: CouponReportSummary;
        recentRedemptions: Array<{
          id: string;
          couponCode: string;
          orderNumber: string | null;
          orderStatus: string | null;
          orderGrandTotal: number | null;
          customerName: string;
          discountRupees: number;
          status: string;
          createdAt: string;
        }>;
      };
    }>("/admin/coupons/report");
    return res.data.data;
  },

  async create(payload: CouponPayload) {
    const res = await apiClient.post<{ success: boolean; message: string; data: AdminCoupon }>(
      "/admin/coupons",
      payload,
    );
    return res.data;
  },

  async update(id: string, payload: Partial<CouponPayload>) {
    const res = await apiClient.patch<{ success: boolean; message: string; data: AdminCoupon }>(
      `/admin/coupons/${encodeURIComponent(id)}`,
      payload,
    );
    return res.data;
  },

  async duplicate(id: string) {
    const res = await apiClient.post<{ success: boolean; message: string; data: AdminCoupon }>(
      `/admin/coupons/${encodeURIComponent(id)}/duplicate`,
    );
    return res.data;
  },

  async toggle(id: string, isActive: boolean) {
    const res = await apiClient.patch<{ success: boolean; message: string; data: AdminCoupon }>(
      `/admin/coupons/${encodeURIComponent(id)}/toggle`,
      { isActive },
    );
    return res.data;
  },

  async archive(id: string) {
    const res = await apiClient.post<{ success: boolean; message: string; data: AdminCoupon }>(
      `/admin/coupons/${encodeURIComponent(id)}/archive`,
    );
    return res.data;
  },
};
