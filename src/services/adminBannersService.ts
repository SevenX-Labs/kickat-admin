import { apiClient } from "./api";

export type BannerKind = "COUPON" | "IMAGE";
export type BannerTheme = "ORANGE" | "CREAM" | "NAVY";
export type BannerTextAlign = "LEFT" | "CENTER" | "RIGHT";
export type BannerTextTone = "LIGHT" | "DARK";
export type BannerStatus = "ACTIVE" | "SCHEDULED" | "EXPIRED" | "OFF";

export interface AdminBanner {
  id: string;
  internalName: string;
  title: string;
  bannerKind: BannerKind;
  couponId: string | null;
  coupon: {
    id: string;
    code: string;
    title: string;
    type: "PERCENT" | "FIXED";
    value: number;
    audience: "EVERYONE" | "FIRST_ORDER";
    autoApply: boolean;
    showInList: boolean;
    isActive: boolean;
    isArchived: boolean;
    live: boolean;
    discountText: string;
    audienceText: string | null;
    conditions: string[];
    autoApplyText: string | null;
    fullSentence: string;
    endDateText: string | null;
  } | null;
  couponHiddenOrInactiveWarning: boolean;
  theme: BannerTheme;
  heading: string;
  subtext: string;
  buttonText: string;
  imageUrl: string | null;
  mobileImageUrl: string | null;
  imageAlt: string;
  textAlign: BannerTextAlign;
  textTone: BannerTextTone;
  imageOnly: boolean;
  linkUrl: string;
  order: number;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  status: BannerStatus;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface BannerPayload {
  internalName: string;
  bannerKind: BannerKind;
  couponId?: string | null;
  theme?: BannerTheme;
  heading?: string | null;
  subtext?: string | null;
  buttonText?: string | null;
  imageUrl?: string | null;
  mobileImageUrl?: string | null;
  imageAlt?: string | null;
  textAlign?: BannerTextAlign;
  textTone?: BannerTextTone;
  imageOnly?: boolean;
  linkUrl?: string | null;
  startsAt: string;
  endsAt: string;
  order?: number;
  isActive: boolean;
}

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/svg+xml",
];
const MAX_BYTES = 4 * 1024 * 1024;

export const AdminBannersService = {
  async list() {
    const res = await apiClient.get<{
      success: boolean;
      data: AdminBanner[];
      meta: { activeCount: number; maxActive: number };
    }>("/admin/banners");
    return res.data;
  },

  async create(payload: BannerPayload) {
    const res = await apiClient.post<{ success: boolean; message: string; data: AdminBanner }>(
      "/admin/banners",
      payload,
    );
    return res.data;
  },

  async update(id: string, payload: Partial<BannerPayload>) {
    const res = await apiClient.patch<{ success: boolean; message: string; data: AdminBanner }>(
      `/admin/banners/${encodeURIComponent(id)}`,
      payload,
    );
    return res.data;
  },

  async duplicate(id: string) {
    const res = await apiClient.post<{ success: boolean; message: string; data: AdminBanner }>(
      `/admin/banners/${encodeURIComponent(id)}/duplicate`,
    );
    return res.data;
  },

  async toggle(id: string, isActive: boolean) {
    const res = await apiClient.patch<{ success: boolean; message: string; data: AdminBanner }>(
      `/admin/banners/${encodeURIComponent(id)}/toggle`,
      { isActive },
    );
    return res.data;
  },

  async reorder(ids: string[]) {
    const res = await apiClient.patch<{ success: boolean; message: string }>(
      "/admin/banners/reorder",
      { ids },
    );
    return res.data;
  },

  async remove(id: string) {
    const res = await apiClient.delete<{ success: boolean; message: string }>(
      `/admin/banners/${encodeURIComponent(id)}`,
    );
    return res.data;
  },

  async uploadBannerImage(file: File): Promise<string> {
    if (!ALLOWED_TYPES.includes(file.type)) {
      throw new Error("Only JPEG, PNG, WebP, GIF, or SVG images are allowed.");
    }
    if (file.size > MAX_BYTES) {
      throw new Error("Image must be 4 MB or smaller.");
    }
    const form = new FormData();
    form.append("file", file);
    const res = await apiClient.post<{ success: boolean; url: string }>(
      "/admin/upload/banner",
      form,
      { headers: { "Content-Type": "multipart/form-data" } },
    );
    return res.data.url;
  },
};
