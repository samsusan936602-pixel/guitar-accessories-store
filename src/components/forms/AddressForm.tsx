"use client";

import { useState } from "react";
import type { AddressInput } from "@/lib/client/types";

interface AddressFormProps {
  initial?: Partial<AddressInput>;
  onSubmit: (data: AddressInput) => Promise<void>;
  submitLabel: string;
}

export function AddressForm({ initial, onSubmit, submitLabel }: AddressFormProps) {
  const [form, setForm] = useState<AddressInput>({
    recipient: initial?.recipient ?? "",
    line1: initial?.line1 ?? "",
    line2: initial?.line2 ?? "",
    city: initial?.city ?? "",
    region: initial?.region ?? "",
    postalCode: initial?.postalCode ?? "",
    countryCode: initial?.countryCode ?? "US",
    label: initial?.label ?? "",
    isDefault: initial?.isDefault ?? false,
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!form.recipient.trim()) e.recipient = "Recipient is required";
    if (!form.line1.trim()) e.line1 = "Address line 1 is required";
    if (!form.city.trim()) e.city = "City is required";
    if (!form.postalCode.trim()) e.postalCode = "Postal code is required";
    if (!/^[A-Z]{2}$/.test(form.countryCode)) e.countryCode = "Must be 2-letter country code";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      await onSubmit(form);
    } finally {
      setLoading(false);
    }
  };

  const field = (name: keyof AddressInput, label: string, type = "text", required = false) => (
    <div>
      <label htmlFor={name} className="block text-sm font-medium text-gray-700">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <input
        id={name}
        type={type}
        value={String(form[name] ?? "")}
        onChange={(e) => setForm((p) => ({ ...p, [name]: e.target.value }))}
        className={`mt-1 block w-full rounded-md border px-3 py-2 text-sm ${
          errors[name] ? "border-red-500" : "border-gray-300"
        } focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500`}
      />
      {errors[name] && <p className="mt-1 text-xs text-red-500">{errors[name]}</p>}
    </div>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {field("label", "Label (e.g. Home, Office)")}
      {field("recipient", "Recipient Name", "text", true)}
      {field("line1", "Address Line 1", "text", true)}
      {field("line2", "Address Line 2")}
      <div className="grid grid-cols-2 gap-4">
        {field("city", "City", "text", true)}
        {field("region", "State / Region")}
      </div>
      <div className="grid grid-cols-2 gap-4">
        {field("postalCode", "Postal Code", "text", true)}
        {field("countryCode", "Country Code", "text", true)}
      </div>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={form.isDefault}
          onChange={(e) => setForm((p) => ({ ...p, isDefault: e.target.checked }))}
          className="rounded border-gray-300 text-indigo-600"
        />
        <span className="text-sm text-gray-700">Set as default address</span>
      </label>
      <button
        type="submit"
        disabled={loading}
        className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {loading ? "Saving..." : submitLabel}
      </button>
    </form>
  );
}
