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
  mobileImageMissing?: boolean;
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

export const BANNER_IMAGE_SPECS = {
  desktop: {
    label: "Banner Image (Web & Mobile)",
    aspect: 3 / 1,
    aspectLabel: "3:1",
    recommendedW: 1920,
    recommendedH: 640,
    minW: 1200,
    minH: 400,
  },
  mobile: {
    label: "Optional Mobile Override",
    aspect: 3 / 1,
    aspectLabel: "3:1",
    recommendedW: 1920,
    recommendedH: 640,
    minW: 1200,
    minH: 400,
  },
} as const;

export type BannerCropSlot = keyof typeof BANNER_IMAGE_SPECS;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
];
const MAX_BYTES = 8 * 1024 * 1024; // Pre-crop limit; exported WebP is well under 4 MB.

export const BANNER_MAX_SOURCE_BYTES = MAX_BYTES;
export const BANNER_ALLOWED_SOURCE_TYPES = ALLOWED_TYPES;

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
      throw new Error("Only JPEG, PNG, or WebP images are allowed.");
    }
    if (file.size > 4 * 1024 * 1024) {
      throw new Error("Cropped image must be 4 MB or smaller.");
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
