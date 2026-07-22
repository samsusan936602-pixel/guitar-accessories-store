"use client";

import type { ProductVariant } from "@/lib/client/types";
import { formatPrice, cn } from "@/lib/utils";

interface VariantSelectorProps {
  variants: ProductVariant[];
  selectedId: string | null;
  onSelect: (variant: ProductVariant) => void;
}

export function VariantSelector({ variants, selectedId, onSelect }: VariantSelectorProps) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-[var(--forest)]">Options</h3>
      <div className="flex flex-wrap gap-2">
        {variants.map((v) => (
          <button
            type="button"
            key={v.id}
            onClick={() => onSelect(v)}
            aria-pressed={selectedId === v.id}
            disabled={!v.available}
            className={cn(
              "min-h-11 rounded-lg border px-4 py-2 text-sm font-medium transition-colors",
              selectedId === v.id
                ? "border-[var(--forest)] bg-[color-mix(in_srgb,var(--sage)_35%,var(--paper))] text-[var(--forest)]"
                : v.available
                  ? "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--forest-soft)]"
                  : "cursor-not-allowed border-[var(--muted)] bg-[var(--paper-strong)] text-[var(--muted)]"
            )}
          >
            <span>{v.name}</span>
            <span className="ml-2 text-xs tabular-nums">{formatPrice(v.priceMinor, v.currency)}</span>
            {selectedId === v.id && <span className="sr-only"> Selected</span>}
            {!v.available && <span className="ml-2 text-xs font-semibold">Unavailable</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
