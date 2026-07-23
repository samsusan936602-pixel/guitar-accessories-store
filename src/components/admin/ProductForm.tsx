"use client";

import { useEffect, useState } from "react";
import { listCategories } from "@/lib/client/api";
import type { AdminProduct, AdminProductInput, Category } from "@/lib/client/types";

interface VariantFormRow {
  id?: string;
  sku: string;
  name: string;
  price: string; // dollars, converted to priceMinor on submit
  stock: string;
}

interface ProductFormProps {
  initial?: AdminProduct;
  submitLabel: string;
  onSubmit: (data: AdminProductInput) => Promise<void>;
  onCancel?: () => void;
}

function toVariantRows(product?: AdminProduct): VariantFormRow[] {
  if (!product || product.variants.length === 0) {
    return [{ sku: "", name: "", price: "", stock: "" }];
  }
  return product.variants.map((v) => ({
    id: v.id,
    sku: v.sku,
    name: v.name,
    price: (v.priceMinor / 100).toFixed(2),
    stock: String(v.stock),
  }));
}

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function ProductForm({ initial, submitLabel, onSubmit, onCancel }: ProductFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [categorySlug, setCategorySlug] = useState(initial?.categorySlug ?? "");
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl ?? "");
  const [brand, setBrand] = useState(initial?.brand ?? "");
  const [variants, setVariants] = useState<VariantFormRow[]>(() => toVariantRows(initial));
  const [categories, setCategories] = useState<Category[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    listCategories()
      .then((res) => setCategories(res.items))
      .catch(() => setCategories([]));
  }, []);

  const updateVariant = (index: number, patch: Partial<VariantFormRow>) => {
    setVariants((prev) => prev.map((v, i) => (i === index ? { ...v, ...patch } : v)));
  };

  const addVariant = () => {
    setVariants((prev) => [...prev, { sku: "", name: "", price: "", stock: "" }]);
  };

  const removeVariant = (index: number) => {
    setVariants((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  };

  const validate = (): string | null => {
    if (!name.trim()) return "Name is required.";
    if (!SLUG_PATTERN.test(slug)) return "Slug must be lowercase letters, numbers, and hyphens (e.g. guitar-strings).";
    if (!description.trim()) return "Description is required.";
    if (!categorySlug) return "Category is required.";
    if (!imageUrl.trim()) return "Image URL is required.";
    try {
      new URL(imageUrl.trim());
    } catch {
      return "Image URL must be a valid URL.";
    }
    if (variants.length === 0) return "At least one variant is required.";
    for (let i = 0; i < variants.length; i++) {
      const v = variants[i];
      if (!v.sku.trim()) return `Variant ${i + 1}: SKU is required.`;
      if (!v.name.trim()) return `Variant ${i + 1}: name is required.`;
      const price = Number(v.price);
      if (!v.price.trim() || !Number.isFinite(price) || price < 0) {
        return `Variant ${i + 1}: price must be a non-negative number.`;
      }
      const stock = Number(v.stock);
      if (!v.stock.trim() || !Number.isInteger(stock) || stock < 0) {
        return `Variant ${i + 1}: stock must be a non-negative integer.`;
      }
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const error = validate();
    if (error) {
      setFormError(error);
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      const payload: AdminProductInput = {
        name: name.trim(),
        slug: slug.trim(),
        description: description.trim(),
        categorySlug,
        imageUrl: imageUrl.trim(),
        ...(brand.trim() ? { brand: brand.trim() } : {}),
        variants: variants.map((v) => ({
          ...(v.id ? { id: v.id } : {}),
          sku: v.sku.trim(),
          name: v.name.trim(),
          priceMinor: Math.round(Number(v.price) * 100),
          stock: Number(v.stock),
        })),
      };
      await onSubmit(payload);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save product");
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    "mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500";

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {formError && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {formError}
        </div>
      )}

      <div className="rounded-lg border border-gray-200 bg-white p-6">
        <h2 className="text-lg font-semibold text-gray-900">Details</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="product-name" className="block text-sm font-medium text-gray-700">Name *</label>
            <input id="product-name" type="text" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} required />
          </div>
          <div>
            <label htmlFor="product-slug" className="block text-sm font-medium text-gray-700">Slug *</label>
            <input
              id="product-slug"
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="guitar-strings-10-46"
              className={inputClass}
              required
            />
          </div>
          <div>
            <label htmlFor="product-category" className="block text-sm font-medium text-gray-700">Category *</label>
            <select
              id="product-category"
              value={categorySlug}
              onChange={(e) => setCategorySlug(e.target.value)}
              className={inputClass}
              required
            >
              <option value="">Select a category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>{c.name}</option>
              ))}
              {/* Keep current value selectable even if categories failed to load */}
              {categorySlug && !categories.some((c) => c.slug === categorySlug) && (
                <option value={categorySlug}>{categorySlug}</option>
              )}
            </select>
          </div>
          <div>
            <label htmlFor="product-brand" className="block text-sm font-medium text-gray-700">Brand</label>
            <input id="product-brand" type="text" value={brand} onChange={(e) => setBrand(e.target.value)} className={inputClass} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="product-image" className="block text-sm font-medium text-gray-700">Image URL *</label>
            <input
              id="product-image"
              type="url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://example.com/image.jpg"
              className={inputClass}
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="product-description" className="block text-sm font-medium text-gray-700">Description *</label>
            <textarea
              id="product-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              className={inputClass}
              required
            />
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-gray-200 bg-white p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900">Variants *</h2>
          <button
            type="button"
            onClick={addVariant}
            className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Add Variant
          </button>
        </div>
        <div className="mt-4 space-y-4">
          {variants.map((variant, index) => (
            <div key={variant.id ?? `new-${index}`} className="rounded-md border border-gray-100 p-4">
              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <label htmlFor={`variant-sku-${index}`} className="block text-xs font-medium text-gray-600">SKU *</label>
                  <input
                    id={`variant-sku-${index}`}
                    type="text"
                    value={variant.sku}
                    onChange={(e) => updateVariant(index, { sku: e.target.value })}
                    className={inputClass}
                    required
                  />
                </div>
                <div>
                  <label htmlFor={`variant-name-${index}`} className="block text-xs font-medium text-gray-600">Name *</label>
                  <input
                    id={`variant-name-${index}`}
                    type="text"
                    value={variant.name}
                    onChange={(e) => updateVariant(index, { name: e.target.value })}
                    className={inputClass}
                    required
                  />
                </div>
                <div>
                  <label htmlFor={`variant-price-${index}`} className="block text-xs font-medium text-gray-600">Price ($) *</label>
                  <input
                    id={`variant-price-${index}`}
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={variant.price}
                    onChange={(e) => updateVariant(index, { price: e.target.value })}
                    className={inputClass}
                    required
                  />
                </div>
                <div>
                  <label htmlFor={`variant-stock-${index}`} className="block text-xs font-medium text-gray-600">Stock *</label>
                  <input
                    id={`variant-stock-${index}`}
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    value={variant.stock}
                    onChange={(e) => updateVariant(index, { stock: e.target.value })}
                    className={inputClass}
                    required
                  />
                </div>
              </div>
              {variants.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeVariant(index)}
                  className="mt-3 text-sm font-medium text-red-600 hover:text-red-800"
                >
                  Remove Variant
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {submitting ? "Saving..." : submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
