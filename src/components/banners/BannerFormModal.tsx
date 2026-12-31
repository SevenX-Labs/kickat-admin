"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Image as ImageIcon,
  TicketPercent,
  Upload,
  X,
  Copy,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import {
  AdminBanner,
  AdminBannersService,
  BannerKind,
  BannerPayload,
  BannerTextAlign,
  BannerTextTone,
  BannerTheme,
} from "@/services/adminBannersService";
import { AdminCoupon, AdminCouponsService } from "@/services/adminCouponsService";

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
  const [imageAlt, setImageAlt] = useState("");
  const [textAlign, setTextAlign] = useState<BannerTextAlign>("LEFT");
  const [textTone, setTextTone] = useState<BannerTextTone>("LIGHT");
  const [imageOnly, setImageOnly] = useState(false);
  const [linkUrl, setLinkUrl] = useState("/shop");
  const [startsAt, setStartsAt] = useState(defaultStartIst());
  const [endsAt, setEndsAt] = useState(defaultEndIst());
  const [order, setOrder] = useState("0");
  const [isActive, setIsActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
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
      setImageUrl(banner.imageUrl || banner.mobileImageUrl || "");
      setImageAlt(banner.imageAlt || "");
      setTextAlign(banner.textAlign || "LEFT");
      setTextTone(banner.textTone || "LIGHT");
      setImageOnly(Boolean(banner.imageOnly));
      setLinkUrl(banner.linkUrl || "/shop");
      setStartsAt(toIstInput(banner.startsAt) || defaultStartIst());
      setEndsAt(toIstInput(banner.endsAt) || defaultEndIst());
      setOrder(String(banner.order ?? 0));
      setIsActive(Boolean(banner.isActive));
      setCopiedUrl(false);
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
      setImageAlt("");
      setTextAlign("LEFT");
      setTextTone("LIGHT");
      setImageOnly(false);
      setLinkUrl("/shop");
      setStartsAt(defaultStartIst());
      setEndsAt(defaultEndIst());
      setOrder("0");
      setIsActive(false);
      setCopiedUrl(false);
    }
  }, [open, banner]);

  const selectedCoupon = useMemo(
    () => coupons.find((c) => c.id === couponId) || null,
    [coupons, couponId],
  );

  const previewDiscount = selectedCoupon
    ? selectedCoupon.type === "PERCENT"
      ? `${selectedCoupon.value}% OFF`
      : `Rs ${selectedCoupon.value} OFF`
    : "10% OFF";
  const previewAudience =
    selectedCoupon?.audience === "FIRST_ORDER" ? "on your first order" : selectedCoupon?.title || "on your order";
  const previewConditions = useMemo(() => {
    if (!selectedCoupon) return ["up to Rs 50"];
    const out: string[] = [];
    if (selectedCoupon.type === "PERCENT" && selectedCoupon.maxDiscountRupees) {
      out.push(`up to Rs ${selectedCoupon.maxDiscountRupees}`);
    }
    if (selectedCoupon.minOrderRupees > 0) {
      out.push(`on orders over Rs ${selectedCoupon.minOrderRupees}`);
    }
    return out;
  }, [selectedCoupon]);

  if (!open) return null;

  const themeBg =
    theme === "CREAM"
      ? "bg-gradient-to-br from-[#fffaf0] to-[#fbe4b9] text-[#111c24] border border-[#f0d7b0]"
      : theme === "NAVY"
        ? "bg-gradient-to-br from-[#111c24] to-[#223b4c] text-white"
        : "bg-gradient-to-br from-[#f99205] to-[#d95a00] text-white";

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const url = await AdminBannersService.uploadBannerImage(file);
      setImageUrl(url);
      setCopiedUrl(false);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || "Image upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleCopyUrl = async () => {
    const trimmed = imageUrl.trim();
    if (!trimmed) return;
    try {
      await navigator.clipboard.writeText(trimmed);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setError("Could not copy URL. Please select and copy it manually.");
    }
  };

  const handleModalPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    if (step !== "FORM") return;
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith("image/")) {
        const pastedFile = item.getAsFile();
        if (pastedFile) {
          e.preventDefault();
          void handleUpload(pastedFile);
          return;
        }
      }
    }
  };

  const handleDropFile = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) void handleUpload(file);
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
      setError("Image URL must start with https:// or /");
      return;
    }
    if (bannerKind === "COUPON" && !couponId) {
      setError("Select a coupon to link to this banner.");
      return;
    }
    if (bannerKind === "IMAGE") {
      if (!imageUrl.trim()) {
        setError("Upload a banner image or paste an image URL.");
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
      // Single-image mode: one responsive image serves desktop, tablet & mobile.
      mobileImageUrl: null,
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
    <div
      className="fixed inset-0 z-50 bg-[#2A241E]/45 backdrop-blur-xs flex items-center justify-center p-4"
      onPaste={handleModalPaste}
    >
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-white rounded-3xl border border-slate-200 shadow-2xl">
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
                {banner ? `Edit ${banner.internalName}` : step === "TYPE" ? "Add Homepage Banner" : bannerKind === "COUPON" ? "New Coupon Banner" : "New Image Banner"}
              </h2>
              <p className="text-xs text-slate-500">All dates use India Standard Time (IST). Max 5 active banners.</p>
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
                Pick a coupon and KickAt builds the ticket banner automatically. Discount, code, conditions and end date always stay synced with the coupon.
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
                Upload one image — auto-adapts for desktop, tablet &amp; mobile (WebP/AVIF + drag/drop or copy/paste URL). Add optional text or use &ldquo;Image only&rdquo; mode.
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

            {/* LIVE DESKTOP + MOBILE PREVIEW */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Live Preview</span>
              <div className="grid grid-cols-1 lg:grid-cols-[1fr_240px] gap-4 items-start">
                {/* Desktop Preview */}
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-400">Desktop</span>
                  {bannerKind === "COUPON" ? (
                    <div className={`rounded-2xl px-5 py-4 flex items-center justify-between gap-4 min-h-[126px] ${themeBg}`}>
                      <div className="space-y-1 min-w-0">
                        <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/20">
                          {heading || (selectedCoupon?.audience === "FIRST_ORDER" ? "First Order Offer" : "Special Offer")}
                        </span>
                        <div className="font-fraunces text-2xl font-black leading-none">{previewDiscount}</div>
                        <div className="text-xs font-semibold opacity-95">{previewAudience}</div>
                        <div className="text-[10px] opacity-85 flex flex-wrap gap-2">
                          {previewConditions.map((c, i) => <span key={i}>{c}</span>)}
                          {selectedCoupon?.autoApply && (
                            <span className="inline-flex items-center gap-1"><Sparkles className="h-2.5 w-2.5" /> Applied automatically at checkout</span>
                          )}
                        </div>
                      </div>
                      {imageUrl && (
                        <img src={imageUrl} alt="preview" className="h-20 w-20 object-contain shrink-0" />
                      )}
                      <div className="border-l border-dashed border-current/40 pl-4 flex flex-col items-center gap-1.5 shrink-0">
                        <div className="bg-white text-[#111c24] px-2.5 py-1 rounded-lg border border-dashed border-orange-400 text-xs font-mono font-bold flex items-center gap-1.5">
                          {selectedCoupon?.code || "CODE"} <Copy className="h-3 w-3" />
                        </div>
                        <span className="text-[10px] font-bold px-3 py-1 rounded-full bg-[#111c24] text-white inline-flex items-center gap-1">
                          {buttonText || "Shop Now"} <ArrowRight className="h-2.5 w-2.5" />
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="relative rounded-2xl overflow-hidden bg-slate-200 h-[126px]">
                      {imageUrl ? (
                        imageOnly ? (
                          <>
                            <img src={imageUrl} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover blur-md scale-110 opacity-90" />
                            <img src={imageUrl} alt="desktop preview" className="relative z-[1] w-full h-full object-contain" />
                          </>
                        ) : (
                          <img src={imageUrl} alt="desktop preview" className="w-full h-full object-cover" />
                        )
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">Upload or paste banner image (1440×320px)</div>
                      )}
                      {!imageOnly && (heading || subtext || buttonText) && (
                        <div
                          className={`absolute inset-0 flex flex-col justify-center px-5 gap-1 ${
                            textAlign === "CENTER" ? "items-center text-center" : textAlign === "RIGHT" ? "items-end text-right" : "items-start text-left"
                          } ${textTone === "DARK" ? "bg-white/65 text-[#111c24]" : "bg-[#111c24]/50 text-white"}`}
                        >
                          {heading && <div className="font-fraunces text-lg font-bold leading-tight">{heading}</div>}
                          {subtext && <div className="text-[11px]">{subtext}</div>}
                          {buttonText && <span className="mt-1 px-3 py-0.5 rounded-full bg-orange-500 text-white text-[10px] font-bold">{buttonText}</span>}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Mobile Preview */}
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-400">Mobile (360px)</span>
                  {bannerKind === "COUPON" ? (
                    <div className={`rounded-2xl p-3 space-y-2 ${themeBg}`}>
                      <div className="font-fraunces text-lg font-black leading-none">{previewDiscount}</div>
                      <div className="text-[10px] opacity-90">{previewConditions.join(" · ")}</div>
                      <div className="border-t border-dashed border-current/40 pt-2 flex items-center justify-between gap-1">
                        <span className="bg-white text-[#111c24] px-2 py-0.5 rounded text-[10px] font-mono font-bold">
                          {selectedCoupon?.code || "CODE"}
                        </span>
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-[#111c24] text-white">
                          {buttonText || "Shop Now"}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="relative rounded-2xl overflow-hidden bg-slate-200 h-[116px]">
                      {imageUrl ? (
                        imageOnly ? (
                          <>
                            <img src={imageUrl} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover blur-md scale-110 opacity-90" />
                            <img src={imageUrl} alt="mobile preview" className="relative z-[1] w-full h-full object-contain" />
                          </>
                        ) : (
                          <img src={imageUrl} alt="mobile preview" className="w-full h-full object-cover" />
                        )
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-500 text-center px-2">Auto-fits from same image</div>
                      )}
                      {!imageOnly && heading && (
                        <div className={`absolute inset-0 flex flex-col justify-center px-3 ${textTone === "DARK" ? "bg-white/65 text-[#111c24]" : "bg-[#111c24]/50 text-white"}`}>
                          <div className="font-fraunces text-xs font-bold">{heading}</div>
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
                      placeholder="Welcome Offer"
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
                    Optional Product or Pet Image (480×480px, max 4 MB — upload, paste image with Ctrl+V, or paste URL)
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer hover:bg-slate-100">
                      <Upload className="h-3.5 w-3.5 text-orange-500" />
                      {uploading ? "Uploading..." : imageUrl ? "Replace Image" : "Upload Image"}
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleUpload(e.target.files?.[0])} />
                    </label>
                    <input
                      type="text"
                      value={imageUrl}
                      onChange={(e) => { setImageUrl(e.target.value); setCopiedUrl(false); }}
                      placeholder="https://... (or paste image URL here)"
                      className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:border-orange-500"
                    />
                    {imageUrl && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleCopyUrl()}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                            copiedUrl
                              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                              : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                          {copiedUrl ? "Copied!" : "Copy URL"}
                        </button>
                        <button type="button" onClick={() => { setImageUrl(""); setCopiedUrl(false); }} className="text-xs font-bold text-rose-600 px-2">
                          Remove
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-xs font-bold text-slate-700">
                      Banner Image * (1440×320px recommended, max 4 MB)
                    </span>
                    <span className="text-[11px] font-medium text-slate-500">
                      One image auto-adapts for desktop, tablet &amp; mobile
                    </span>
                  </div>

                  <div
                    onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={handleDropFile}
                    className={`rounded-2xl border-2 border-dashed p-3.5 transition-colors ${
                      dragOver
                        ? "border-orange-500 bg-orange-50"
                        : "border-slate-300 bg-slate-50/70"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer hover:border-orange-400 shrink-0 shadow-xs">
                        <Upload className="h-4 w-4 text-orange-500" />
                        {uploading ? "Optimizing to WebP/AVIF..." : imageUrl ? "Replace Image" : "Upload Image"}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => void handleUpload(e.target.files?.[0])}
                        />
                      </label>
                      <span className="text-[11px] text-slate-500 leading-snug">
                        Click to upload, drag &amp; drop here, or press <strong>Ctrl+V</strong> to paste an image directly — or paste an image URL below.
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={imageUrl}
                        onChange={(e) => { setImageUrl(e.target.value); setCopiedUrl(false); }}
                        placeholder="Image URL appears here after upload — or paste an https:// URL"
                        className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono text-slate-700 focus:outline-none focus:border-orange-500"
                      />
                      {imageUrl && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleCopyUrl()}
                            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors shrink-0 ${
                              copiedUrl
                                ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                            {copiedUrl ? "Copied!" : "Copy URL"}
                          </button>
                          <button
                            type="button"
                            onClick={() => { setImageUrl(""); setCopiedUrl(false); }}
                            className="px-2.5 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 shrink-0"
                          >
                            Remove
                          </button>
                        </>
                      )}
                    </div>
                  </div>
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
              <button type="submit" disabled={saving || uploading} className="px-5 py-2.5 rounded-xl bg-orange-500 text-white text-xs font-bold hover:bg-orange-600 disabled:opacity-60">
                {saving ? "Saving..." : banner ? "Save Changes" : "Create Banner"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
