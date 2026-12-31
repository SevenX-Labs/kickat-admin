"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Image as ImageIcon,
  TicketPercent,
  Upload,
  X,
} from "lucide-react";
import {
  AdminBanner,
  AdminBannersService,
  BANNER_ALLOWED_SOURCE_TYPES,
  BANNER_IMAGE_SPECS,
  BANNER_MAX_SOURCE_BYTES,
  BannerCropSlot,
  BannerKind,
  BannerPayload,
  BannerTextAlign,
  BannerTextTone,
  BannerTheme,
} from "@/services/adminBannersService";
import { AdminCoupon, AdminCouponsService } from "@/services/adminCouponsService";
import { BannerImageCropperModal } from "./BannerImageCropperModal";

interface BannerFormModalProps {
  open: boolean;
  banner: AdminBanner | null;
  onClose: () => void;
  onSave: (payload: BannerPayload, editId?: string) => Promise<void>;
}

function toIstInput(iso?: string | null): string {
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

function defaultStartIst(): string {
  return toIstInput(new Date().toISOString());
}

function defaultEndIst(): string {
  const d = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  return toIstInput(d.toISOString());
}

function isSafeLinkClient(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("/")) return !trimmed.startsWith("//");
  try {
    return new URL(trimmed).protocol === "https:";
  } catch {
    return false;
  }
}

function readImageDimensions(file: File): Promise<{ w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const dims = { w: img.naturalWidth, h: img.naturalHeight };
      URL.revokeObjectURL(url);
      resolve(dims);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read image dimensions. Please choose a valid image file."));
    };
    img.src = url;
  });
}

export function BannerFormModal({ open, banner, onClose, onSave }: BannerFormModalProps) {
  const [step, setStep] = useState<"TYPE" | "FORM">("TYPE");
  const [bannerKind, setBannerKind] = useState<BannerKind>("COUPON");
  const [internalName, setInternalName] = useState("");
  const [couponId, setCouponId] = useState("");
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [theme, setTheme] = useState<BannerTheme>("ORANGE");
  const [heading, setHeading] = useState("");
  const [subtext, setSubtext] = useState("");
  const [buttonText, setButtonText] = useState("Shop Now");
  const [imageUrl, setImageUrl] = useState("");
  const [mobileImageUrl, setMobileImageUrl] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const [textAlign, setTextAlign] = useState<BannerTextAlign>("LEFT");
  const [textTone, setTextTone] = useState<BannerTextTone>("LIGHT");
  const [imageOnly, setImageOnly] = useState(false);
  const [linkUrl, setLinkUrl] = useState("/shop");
  const [startsAt, setStartsAt] = useState(defaultStartIst());
  const [endsAt, setEndsAt] = useState(defaultEndIst());
  const [order, setOrder] = useState("0");
  const [isActive, setIsActive] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [copiedSlot, setCopiedSlot] = useState<string | null>(null);
  const [activeCrop, setActiveCrop] = useState<{ file: File; slot: BannerCropSlot } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setActiveCrop(null);
    setCopiedSlot(null);
    AdminCouponsService.list()
      .then((res) => setCoupons((res.data || []).filter((c) => !c.isArchived)))
      .catch(() => setCoupons([]));

    if (banner) {
      setStep("FORM");
      setBannerKind(banner.bannerKind);
      setInternalName(banner.internalName || banner.title);
      setCouponId(banner.couponId || "");
      setTheme(banner.theme || "ORANGE");
      setHeading(banner.heading || "");
      setSubtext(banner.subtext || "");
      setButtonText(banner.buttonText || "Shop Now");
      setImageUrl(banner.imageUrl || "");
      setMobileImageUrl(banner.mobileImageUrl || "");
      setImageAlt(banner.imageAlt || "");
      setTextAlign(banner.textAlign || "LEFT");
      setTextTone(banner.textTone || "LIGHT");
      setImageOnly(Boolean(banner.imageOnly));
      setLinkUrl(banner.linkUrl || "/shop");
      setStartsAt(toIstInput(banner.startsAt) || defaultStartIst());
      setEndsAt(toIstInput(banner.endsAt) || defaultEndIst());
      setOrder(String(banner.order ?? 0));
      setIsActive(Boolean(banner.isActive));
    } else {
      setStep("TYPE");
      setBannerKind("COUPON");
      setInternalName("");
      setCouponId("");
      setTheme("ORANGE");
      setHeading("");
      setSubtext("");
      setButtonText("Shop Now");
      setImageUrl("");
      setMobileImageUrl("");
      setImageAlt("");
      setTextAlign("LEFT");
      setTextTone("LIGHT");
      setImageOnly(false);
      setLinkUrl("/shop");
      setStartsAt(defaultStartIst());
      setEndsAt(defaultEndIst());
      setOrder("0");
      setIsActive(false);
    }
  }, [open, banner]);

  const selectedCoupon = useMemo(
    () => coupons.find((c) => c.id === couponId) || null,
    [coupons, couponId],
  );

  const previewDiscount = selectedCoupon
    ? selectedCoupon.type === "PERCENT"
      ? `${selectedCoupon.value}% OFF`
      : `₹${selectedCoupon.value} OFF`
    : "10% OFF";
  const previewAudience =
    selectedCoupon?.audience === "FIRST_ORDER"
      ? "on your first order"
      : selectedCoupon?.title || "on your order";
  const previewSummary = useMemo(() => {
    const parts: string[] = [];
    if (!selectedCoupon) {
      parts.push("Up to ₹50 off");
      parts.push("applied automatically");
      return parts.join(", ");
    }
    if (selectedCoupon.type === "PERCENT" && selectedCoupon.maxDiscountRupees) {
      parts.push(`Up to ₹${selectedCoupon.maxDiscountRupees} off`);
    }
    if (selectedCoupon.minOrderRupees > 0) {
      parts.push(`on orders over ₹${selectedCoupon.minOrderRupees}`);
    }
    if (selectedCoupon.autoApply) {
      parts.push(parts.length > 0 ? "applied automatically" : "Applied automatically at checkout");
    }
    return parts.join(", ");
  }, [selectedCoupon]);

  if (!open) return null;

  const themeBg =
    theme === "CREAM"
      ? "bg-gradient-to-br from-[#fffdf7] via-[#fcebd0] to-[#f7d6a2] text-[#111c24] border border-[#efd4ab]"
      : theme === "NAVY"
        ? "bg-gradient-to-br from-[#0e1922] via-[#162938] to-[#1f3b4f] text-white"
        : "bg-gradient-to-br from-[#db5a00] via-[#c64700] to-[#9b3300] text-white";

  const previewDiscountColor =
    theme === "CREAM" ? "text-[#b44600]" : theme === "NAVY" ? "text-[#ffb84d]" : "text-white";
  const previewEyebrowBg =
    theme === "CREAM"
      ? "bg-[#b44600] text-white"
      : theme === "NAVY"
        ? "bg-orange-500/25 text-[#ffd591]"
        : "bg-[#111c24]/35 text-[#fff8ee]";
  const previewCtaBg =
    theme === "CREAM"
      ? "bg-[#b44600] text-white"
      : theme === "NAVY"
        ? "bg-[#f99205] text-[#111c24]"
        : "bg-[#111c24] text-white";

  const handleSelectImageForCrop = async (file: File | undefined, slot: BannerCropSlot) => {
    if (!file) return;
    setError(null);
    if (!BANNER_ALLOWED_SOURCE_TYPES.includes(file.type)) {
      setError("Only JPEG, PNG, or WebP images are supported.");
      return;
    }
    if (file.size > BANNER_MAX_SOURCE_BYTES) {
      setError("Source image must be 8 MB or smaller before cropping.");
      return;
    }
    const spec = BANNER_IMAGE_SPECS[slot];
    try {
      const dims = await readImageDimensions(file);
      if (dims.w < spec.minW || dims.h < spec.minH) {
        setError(
          `${spec.label} is too small (${dims.w}×${dims.h}px). Minimum required is ${spec.minW}×${spec.minH}px (recommended ${spec.recommendedW}×${spec.recommendedH}px, ${spec.aspectLabel}).`,
        );
        return;
      }
      setActiveCrop({ file, slot });
    } catch (err: any) {
      setError(err?.message || "Invalid image file.");
    }
  };

  const handleUploadDirect = async (file: File | undefined, slot: "coupon" | BannerCropSlot) => {
    if (!file) return;
    setError(null);
    setUploadingSlot(slot);
    try {
      const url = await AdminBannersService.uploadBannerImage(file);
      if (slot === "mobile") setMobileImageUrl(url);
      else setImageUrl(url);
      setCopiedSlot(null);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Image upload failed.");
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleCopy = async (val: string, slot: string) => {
    if (!val.trim()) return;
    try {
      await navigator.clipboard.writeText(val.trim());
      setCopiedSlot(slot);
      setTimeout(() => setCopiedSlot((cur) => (cur === slot ? null : cur)), 2000);
    } catch {
      setError("Could not copy URL. Please select and copy it manually.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (internalName.trim().length < 2) {
      setError("Internal name is required.");
      return;
    }
    if (!startsAt || !endsAt) {
      setError("Start and end date (IST) are required.");
      return;
    }
    if (new Date(`${endsAt}+05:30`).getTime() <= new Date(`${startsAt}+05:30`).getTime()) {
      setError("End date must be after start date.");
      return;
    }
    if (!isSafeLinkClient(linkUrl)) {
      setError("Link must start with / (internal KickAt page) or https://");
      return;
    }
    if (imageUrl.trim() && !isSafeLinkClient(imageUrl)) {
      setError("Desktop image URL must start with https:// or /");
      return;
    }
    if (mobileImageUrl.trim() && !isSafeLinkClient(mobileImageUrl)) {
      setError("Mobile image URL must start with https:// or /");
      return;
    }
    if (bannerKind === "COUPON" && !couponId) {
      setError("Select a coupon to link to this banner.");
      return;
    }
    if (bannerKind === "IMAGE") {
      if (!imageUrl.trim()) {
        setError("Desktop image (1920×640px, 3:1) is required.");
        return;
      }
      // Both images are required for new image banners.
      const isNew = !banner;
      if (!mobileImageUrl.trim() && isNew) {
        setError("Mobile image (1080×810px, 4:3) is required for new image banners.");
        return;
      }
      if (imageAlt.trim().length < 2) {
        setError("Add an image description (alt text) for accessibility.");
        return;
      }
    }

    const payload: BannerPayload = {
      internalName: internalName.trim(),
      bannerKind,
      couponId: bannerKind === "COUPON" ? couponId : null,
      theme,
      heading: heading.trim() || null,
      subtext: bannerKind === "IMAGE" ? subtext.trim() || null : null,
      buttonText: buttonText.trim() || null,
      imageUrl: imageUrl.trim() || null,
      mobileImageUrl: bannerKind === "IMAGE" ? mobileImageUrl.trim() || null : null,
      imageAlt: imageAlt.trim() || null,
      textAlign,
      textTone,
      imageOnly: bannerKind === "IMAGE" ? imageOnly : false,
      linkUrl: linkUrl.trim() || "/shop",
      startsAt: `${startsAt}:00+05:30`,
      endsAt: `${endsAt}:00+05:30`,
      order: Number(order || 0),
      isActive,
    };

    try {
      setSaving(true);
      await onSave(payload, banner?.id);
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Could not save banner.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 bg-[#2A241E]/45 backdrop-blur-xs flex items-center justify-center p-4">
        <div className="w-full max-w-5xl max-h-[92vh] overflow-y-auto bg-white rounded-3xl border border-slate-200 shadow-2xl">
          <div className="sticky top-0 bg-white px-6 py-4 border-b border-slate-100 flex items-center justify-between z-10">
            <div className="flex items-center gap-2">
              {step === "FORM" && !banner && (
                <button
                  type="button"
                  onClick={() => setStep("TYPE")}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                  aria-label="Back to banner type"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}
              <div>
                <h2 className="font-fraunces text-xl font-bold text-[#2A241E]">
                  {banner
                    ? `Edit ${banner.internalName}`
                    : step === "TYPE"
                      ? "Add Homepage Banner"
                      : bannerKind === "COUPON"
                        ? "New Coupon Banner"
                        : "New Image Banner"}
                </h2>
                <p className="text-xs text-slate-500">
                  All dates use India Standard Time (IST). Max 5 active banners.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {step === "TYPE" ? (
            <div className="p-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => {
                  setBannerKind("COUPON");
                  setStep("FORM");
                }}
                className="text-left p-6 rounded-2xl border-2 border-orange-200 bg-orange-50/50 hover:border-orange-500 hover:bg-orange-50 transition-all space-y-2"
              >
                <TicketPercent className="h-8 w-8 text-orange-500" />
                <h3 className="text-base font-extrabold text-[#2A241E]">Coupon Banner</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Pick a coupon and KickAt builds the 3-zone ticket banner automatically with ₹ pricing, pet cutout, copy button, and end date synced with the coupon.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setBannerKind("IMAGE");
                  setStep("FORM");
                }}
                className="text-left p-6 rounded-2xl border-2 border-slate-200 bg-slate-50/50 hover:border-orange-500 hover:bg-orange-50/40 transition-all space-y-2"
              >
                <ImageIcon className="h-8 w-8 text-slate-700" />
                <h3 className="text-base font-extrabold text-[#2A241E]">Image Banner</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Upload separate <strong>Desktop 1920×640 (3:1)</strong> and <strong>Mobile 1080×810 (4:3)</strong> images with built-in cropper and safe-area guide.
                </p>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-bold text-red-700">
                  {error}
                </div>
              )}

              {/* LIVE PREVIEW — matches exact storefront aspect ratios (3:1 desktop, 4:3 mobile) */}
              <div className="rounded-2xl bg-[#fffdf9] border border-slate-200 p-4 space-y-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Live Preview (Exact Site Shapes)
                </span>
                <div className="grid grid-cols-1 lg:grid-cols-[1fr_220px] gap-4 items-start">
                  {/* Desktop 3:1 */}
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-400">
                      Desktop — 3:1 (1920×640)
                    </span>
                    {bannerKind === "COUPON" ? (
                      <div
                        className={`relative rounded-2xl overflow-hidden grid grid-cols-[42fr_28fr_14px_30fr] aspect-[3/1] shadow-md ${themeBg}`}
                      >
                        <div className="flex flex-col justify-center items-start gap-1 pl-5 pr-2 min-w-0">
                          <span className={`text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full ${previewEyebrowBg}`}>
                            {heading || (selectedCoupon?.audience === "FIRST_ORDER" ? "First Order Offer" : "Special Offer")}
                          </span>
                          <div className={`font-fraunces text-3xl xl:text-4xl font-extrabold leading-[0.95] ${previewDiscountColor}`}>
                            {previewDiscount}
                          </div>
                          <div className="text-xs font-bold leading-tight">{previewAudience}</div>
                          {previewSummary && (
                            <div className="text-[10px] opacity-90 leading-tight">{previewSummary}</div>
                          )}
                        </div>
                        <div className="relative flex items-end justify-center overflow-hidden">
                          <div className="absolute -bottom-6 w-28 h-28 rounded-full bg-white/80" />
                          {imageUrl ? (
                            <img src={imageUrl} alt="preview" className="relative z-[1] h-[92%] w-auto object-contain object-bottom" />
                          ) : (
                            <span className="relative z-[1] mb-2 text-[9px] font-bold opacity-80 bg-black/15 px-2 py-0.5 rounded-full">
                              KickAt pet cutout
                            </span>
                          )}
                        </div>
                        <div className="relative flex items-center justify-center">
                          <span className="absolute -top-2.5 w-5 h-5 rounded-full bg-[#fffdf9]" />
                          <span className="absolute -bottom-2.5 w-5 h-5 rounded-full bg-[#fffdf9]" />
                          <span className="h-[calc(100%-24px)] border-l-2 border-dashed border-current/40" />
                        </div>
                        <div className="flex flex-col items-center justify-center gap-1.5 px-3 text-center">
                          <span className="text-[8px] font-extrabold tracking-widest opacity-85 uppercase">Use Code</span>
                          <div className="bg-white text-[#111c24] px-2 py-1 rounded-lg border border-dashed border-orange-500 text-[11px] font-mono font-extrabold flex items-center gap-1.5">
                            {selectedCoupon?.code || "CODE"}
                            <span className="px-1.5 py-0.5 rounded bg-[#111c24] text-white text-[8px]">Copy</span>
                          </div>
                          <span className={`text-[10px] font-bold px-3 py-1 rounded-full inline-flex items-center gap-1 ${previewCtaBg}`}>
                            {buttonText || "Shop Now"} <ArrowRight className="h-2.5 w-2.5" />
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="relative rounded-2xl overflow-hidden bg-slate-200 aspect-[3/1] shadow-md">
                        {imageUrl ? (
                          <img src={imageUrl} alt="desktop preview" className="w-full h-full object-cover object-center" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs font-semibold text-slate-500">
                            Upload Desktop Image (1920×640, 3:1)
                          </div>
                        )}
                        {!imageOnly && (heading || subtext || buttonText) && (
                          <div
                            className={`absolute inset-0 flex flex-col justify-center px-6 gap-1 ${
                              textAlign === "CENTER"
                                ? "items-center text-center"
                                : textAlign === "RIGHT"
                                  ? "items-end text-right"
                                  : "items-start text-left"
                            } ${textTone === "DARK" ? "bg-white/65 text-[#111c24]" : "bg-[#111c24]/50 text-white"}`}
                          >
                            {heading && <div className="font-fraunces text-lg font-bold leading-tight">{heading}</div>}
                            {subtext && <div className="text-[11px]">{subtext}</div>}
                            {buttonText && (
                              <span className="mt-1 px-3 py-0.5 rounded-full bg-orange-500 text-[#111c24] text-[10px] font-bold">
                                {buttonText}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Mobile 4:3 */}
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-400">
                      Mobile — 4:3 (1080×810)
                    </span>
                    {bannerKind === "COUPON" ? (
                      <div className={`relative rounded-xl overflow-hidden grid grid-cols-[1.55fr_0.85fr] grid-rows-[1fr_10px_auto] aspect-[4/3] shadow-md ${themeBg}`}>
                        <div className="flex flex-col justify-center pl-2.5 gap-0.5 min-w-0">
                          <span className={`text-[7px] font-extrabold uppercase px-1.5 py-0.5 rounded-full w-fit ${previewEyebrowBg}`}>
                            {heading || "First Order"}
                          </span>
                          <div className={`font-fraunces text-xl font-extrabold leading-none ${previewDiscountColor}`}>
                            {previewDiscount}
                          </div>
                          <div className="text-[8px] font-bold leading-tight">{previewAudience}</div>
                        </div>
                        <div className="flex items-end justify-center overflow-hidden relative">
                          <div className="absolute -bottom-3 w-14 h-14 rounded-full bg-white/80" />
                          {imageUrl ? (
                            <img src={imageUrl} alt="mobile preview" className="relative z-[1] h-[90%] w-auto object-contain object-bottom" />
                          ) : null}
                        </div>
                        <div className="col-span-2 relative flex items-center justify-center">
                          <span className="absolute -left-2 w-3.5 h-3.5 rounded-full bg-[#fffdf9]" />
                          <span className="absolute -right-2 w-3.5 h-3.5 rounded-full bg-[#fffdf9]" />
                          <span className="w-[calc(100%-16px)] border-t border-dashed border-current/40" />
                        </div>
                        <div className="col-span-2 flex items-center justify-between gap-1 px-2.5 pb-2 pt-0.5">
                          <span className="bg-white text-[#111c24] px-1.5 py-0.5 rounded text-[8px] font-mono font-extrabold">
                            {selectedCoupon?.code || "CODE"}
                          </span>
                          <span className={`text-[8px] font-bold px-2 py-0.5 rounded-full ${previewCtaBg}`}>
                            {buttonText || "Shop Now"}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="relative rounded-xl overflow-hidden bg-slate-200 aspect-[4/3] shadow-md">
                        {mobileImageUrl ? (
                          <img src={mobileImageUrl} alt="mobile preview" className="w-full h-full object-cover object-center" />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 text-center px-2">
                            <AlertTriangle className="h-4 w-4 mb-1 text-amber-600" />
                            Mobile image missing
                            <span className="text-[9px] font-medium text-amber-700">Hidden on mobile</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Common Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1">
                  <span className="text-xs font-bold text-slate-700">Internal Name *</span>
                  <input
                    type="text"
                    value={internalName}
                    onChange={(e) => setInternalName(e.target.value)}
                    placeholder="First Order Promo Jan"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-orange-500"
                    required
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-bold text-slate-700">Link URL (/path or https://)</span>
                  <input
                    type="text"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="/shop or /category/dog"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-orange-500"
                  />
                </label>
              </div>

              {bannerKind === "COUPON" ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="space-y-1">
                      <span className="text-xs font-bold text-slate-700">Select Coupon *</span>
                      <select
                        value={couponId}
                        onChange={(e) => setCouponId(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-white focus:outline-none focus:border-orange-500"
                        required
                      >
                        <option value="">Choose a coupon...</option>
                        {coupons.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.code} — {c.label} {!c.isActive ? "(OFF)" : !c.showInList ? "(Hidden)" : ""}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="text-xs font-bold text-slate-700">Ticket Theme</span>
                      <select
                        value={theme}
                        onChange={(e) => setTheme(e.target.value as BannerTheme)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-white focus:outline-none focus:border-orange-500"
                      >
                        <option value="ORANGE">KickAt Orange</option>
                        <option value="CREAM">Warm Cream</option>
                        <option value="NAVY">KickAt Navy</option>
                      </select>
                    </label>
                  </div>

                  {selectedCoupon && (!selectedCoupon.isActive || !selectedCoupon.showInList) && (
                    <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-800">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                      <span>
                        {selectedCoupon.code} is currently {!selectedCoupon.isActive ? "switched OFF" : "hidden from customer list"}. This banner will stay hidden until the coupon is active and visible.
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="space-y-1">
                      <span className="text-xs font-bold text-slate-700">Short Heading (optional)</span>
                      <input
                        type="text"
                        value={heading}
                        onChange={(e) => setHeading(e.target.value)}
                        placeholder="First Order Offer"
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-orange-500"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs font-bold text-slate-700">Button Text</span>
                      <input
                        type="text"
                        value={buttonText}
                        onChange={(e) => setButtonText(e.target.value)}
                        placeholder="Shop Now"
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-orange-500"
                      />
                    </label>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-700">
                      Optional Product or Pet Cutout (leave empty to use KickAt&rsquo;s built-in dog/cat cutout)
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer hover:bg-slate-100">
                        <Upload className="h-3.5 w-3.5 text-orange-500" />
                        {uploadingSlot === "coupon" ? "Uploading..." : imageUrl ? "Replace Cutout" : "Upload Cutout"}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            void handleUploadDirect(e.target.files?.[0], "coupon");
                            e.target.value = "";
                          }}
                        />
                      </label>
                      <input
                        type="text"
                        value={imageUrl}
                        onChange={(e) => setImageUrl(e.target.value)}
                        placeholder="https://... (optional cutout URL)"
                        className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
                      />
                      {imageUrl && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleCopy(imageUrl, "coupon")}
                            className={`inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold border ${
                              copiedSlot === "coupon"
                                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                                : "bg-white border-slate-200 text-slate-700"
                            }`}
                          >
                            {copiedSlot === "coupon" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                            {copiedSlot === "coupon" ? "Copied!" : "Copy URL"}
                          </button>
                          <button type="button" onClick={() => setImageUrl("")} className="text-xs font-bold text-rose-600 px-2">
                            Remove
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {banner && !mobileImageUrl && (
                    <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-semibold text-amber-800">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                      <span>
                        <strong>Mobile image missing.</strong> Until you upload a 4:3 mobile image (1080×810px, min 720×540px), this banner will be hidden on mobile devices.
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {(["desktop", "mobile"] as BannerCropSlot[]).map((slot) => {
                      const spec = BANNER_IMAGE_SPECS[slot];
                      const currentUrl = slot === "desktop" ? imageUrl : mobileImageUrl;
                      const isUploading = uploadingSlot === slot;
                      return (
                        <div key={slot} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-[#2A241E]">
                              {spec.label} * ({spec.aspectLabel})
                            </span>
                            <span className="text-[10.5px] font-semibold text-slate-500">
                              {spec.recommendedW}×{spec.recommendedH} (min {spec.minW}×{spec.minH})
                            </span>
                          </div>

                          <label className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border-2 border-dashed border-slate-300 bg-white text-xs font-bold text-slate-700 cursor-pointer hover:border-orange-500">
                            <Upload className="h-4 w-4 text-orange-500" />
                            {isUploading
                              ? "Optimizing & uploading..."
                              : currentUrl
                                ? `Replace & Crop ${spec.aspectLabel}`
                                : `Upload & Crop ${spec.aspectLabel}`}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="hidden"
                              onChange={(e) => {
                                void handleSelectImageForCrop(e.target.files?.[0], slot);
                                e.target.value = "";
                              }}
                            />
                          </label>

                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={currentUrl}
                              onChange={(e) =>
                                slot === "desktop"
                                  ? setImageUrl(e.target.value)
                                  : setMobileImageUrl(e.target.value)
                              }
                              placeholder="https://... (cropped URL or paste existing)"
                              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-mono text-slate-700"
                            />
                            {currentUrl && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleCopy(currentUrl, slot)}
                                  className={`p-1.5 rounded-lg border ${
                                    copiedSlot === slot
                                      ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                                      : "bg-white border-slate-200 text-slate-600"
                                  }`}
                                  title={copiedSlot === slot ? "Copied!" : "Copy URL"}
                                >
                                  {copiedSlot === slot ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    slot === "desktop" ? setImageUrl("") : setMobileImageUrl("")
                                  }
                                  className="text-[11px] font-bold text-rose-600 px-1.5"
                                >
                                  Clear
                                </button>
                              </>
                            )}
                          </div>
                          <p className="text-[10.5px] text-slate-500">
                            Safe area: keep important text inside the middle 90%.
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-slate-700">Image Description (Alt Text) *</span>
                    <input
                      type="text"
                      value={imageAlt}
                      onChange={(e) => setImageAlt(e.target.value)}
                      placeholder="Happy dog and cat with KickAt grooming essentials"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-orange-500"
                      required
                    />
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer w-fit">
                    <input
                      type="checkbox"
                      checked={imageOnly}
                      onChange={(e) => setImageOnly(e.target.checked)}
                      className="accent-orange-500"
                    />
                    Image only (design already contains text; whole banner is clickable)
                  </label>

                  {!imageOnly && (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <label className="space-y-1">
                          <span className="text-xs font-bold text-slate-700">Heading (optional)</span>
                          <input type="text" value={heading} onChange={(e) => setHeading(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" />
                        </label>
                        <label className="space-y-1">
                          <span className="text-xs font-bold text-slate-700">Button Text (optional)</span>
                          <input type="text" value={buttonText} onChange={(e) => setButtonText(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" />
                        </label>
                      </div>
                      <label className="block space-y-1">
                        <span className="text-xs font-bold text-slate-700">Subtext (optional)</span>
                        <input type="text" value={subtext} onChange={(e) => setSubtext(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm" />
                      </label>
                      <div className="grid grid-cols-2 gap-4">
                        <label className="space-y-1">
                          <span className="text-xs font-bold text-slate-700">Text Position</span>
                          <select value={textAlign} onChange={(e) => setTextAlign(e.target.value as BannerTextAlign)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                            <option value="LEFT">Left</option>
                            <option value="CENTER">Center</option>
                            <option value="RIGHT">Right</option>
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-xs font-bold text-slate-700">Text Color</span>
                          <select value={textTone} onChange={(e) => setTextTone(e.target.value as BannerTextTone)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white">
                            <option value="LIGHT">Light text (dark shade)</option>
                            <option value="DARK">Dark text (light shade)</option>
                          </select>
                        </label>
                      </div>
                    </>
                  )}
                </>
              )}

              {/* Schedule & Active */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="text-xs font-bold text-slate-700">Start Date (IST) *</span>
                  <input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" required />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-bold text-slate-700">End Date (IST) *</span>
                  <input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" required />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-bold text-slate-700">Position</span>
                  <input type="number" min={0} value={order} onChange={(e) => setOrder(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
                </label>
              </div>

              <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer w-fit">
                <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="accent-orange-500" />
                Active (ON)
              </label>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingSlot !== null}
                  className="px-5 py-2.5 rounded-xl bg-orange-500 text-white text-xs font-bold hover:bg-orange-600 disabled:opacity-60"
                >
                  {saving ? "Saving..." : banner ? "Save Changes" : "Create Banner"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {activeCrop && (
        <BannerImageCropperModal
          file={activeCrop.file}
          slot={activeCrop.slot}
          onCancel={() => setActiveCrop(null)}
          onCropComplete={(croppedFile) => {
            const slot = activeCrop.slot;
            setActiveCrop(null);
            void handleUploadDirect(croppedFile, slot);
          }}
        />
      )}
    </>
  );
}
