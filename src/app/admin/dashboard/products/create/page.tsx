"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, Plus } from "lucide-react";
import { ProductForm } from "@/components/products/ProductForm";
import { slugify } from "@/components/products/slugUtils";
import { AdminProductService } from "@/services/adminProductService";
import { AdminProductItem } from "@/types/admin-product";
import { Skeleton } from "@/components/ui/Skeleton";

function buildDuplicatedDraft(source: AdminProductItem): AdminProductItem {
  const copyName = `${source.name} (Copy)`;
  const sourceImages =
    Array.isArray(source.images) && source.images.length > 0
      ? [...source.images]
      : source.imageUrl
      ? [source.imageUrl]
      : [];

  return {
    ...source,
    id: "",
    name: copyName,
    slug: source.slug ? `${source.slug}-copy` : slugify(copyName),
    sku: "",
    images: sourceImages,
    imageUrl: sourceImages[0] || source.imageUrl || "",
    variants: Array.isArray(source.variants)
      ? source.variants.map((v) => ({
          ...v,
          id: undefined,
          productId: undefined,
          sku: "",
          images: Array.isArray(v.images)
            ? [...v.images]
            : v.imageUrl
            ? [v.imageUrl]
            : [],
        }))
      : [],
  };
}

function CreateProductContent() {
  const searchParams = useSearchParams();
  const duplicateFromId = searchParams.get("duplicateFrom");

  const [loading, setLoading] = useState(Boolean(duplicateFromId));
  const [duplicateDraft, setDuplicateDraft] = useState<AdminProductItem | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!duplicateFromId) {
      setLoading(false);
      setDuplicateDraft(null);
      setError(null);
      return;
    }

    let mounted = true;
    setLoading(true);
    setError(null);

    AdminProductService.getProductById(duplicateFromId)
      .then((res) => {
        if (!mounted) return;
        if (res?.success && res?.data) {
          setDuplicateDraft(buildDuplicatedDraft(res.data));
        } else {
          setError("Could not find the source product to duplicate.");
        }
      })
      .catch((err: unknown) => {
        if (!mounted) return;
        setError(
          AdminProductService.extractErrorMessage(
            err,
            "Failed to load product details for duplication."
          )
        );
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [duplicateFromId]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto space-y-6 pb-24 animate-pulse">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-xl" />
          <div className="space-y-2">
            <Skeleton className="h-7 w-52 rounded-lg" />
            <Skeleton className="h-4 w-72 rounded-md" />
          </div>
        </div>
        <Skeleton className="h-20 w-full rounded-2xl" />
        <Skeleton className="h-96 w-full rounded-3xl" />
      </div>
    );
  }

  if (duplicateFromId && (error || !duplicateDraft)) {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 bg-white rounded-3xl border border-slate-200/80 shadow-xs text-center space-y-4">
        <div className="h-12 w-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h2 className="font-fraunces text-xl font-bold text-slate-900">
          Unable to Duplicate Product
        </h2>
        <p className="text-xs text-slate-500">
          {error || "The source product could not be loaded."}
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <Link
            href="/admin/dashboard/products"
            className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 transition flex items-center gap-1.5"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Products
          </Link>
          <Link
            href="/admin/dashboard/products/create"
            className="px-4 py-2 text-xs font-bold rounded-xl bg-[#FF7A00] text-white hover:bg-orange-600 transition flex items-center gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            Start Blank Product
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ProductForm
      key={duplicateFromId || "new-product"}
      mode="create"
      initialProduct={duplicateDraft}
      isDuplicate={Boolean(duplicateDraft)}
    />
  );
}

export default function CreateProductPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-5xl mx-auto space-y-6 pb-24 animate-pulse">
          <Skeleton className="h-12 w-64 rounded-xl" />
          <Skeleton className="h-96 w-full rounded-3xl" />
        </div>
      }
    >
      <CreateProductContent />
    </Suspense>
  );
}
