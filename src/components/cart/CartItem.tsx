"use client";

import Image from "next/image";
import type { CartItem as CartItemType } from "@/lib/client/types";
import { formatPrice } from "@/lib/utils";
import { useCart } from "@/contexts/CartContext";

export function CartItem({ item }: { item: CartItemType }) {
  const { updateItem, removeItem } = useCart();

  return (
    <div className="flex gap-4 py-4 border-b border-gray-200">
      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-md bg-gray-100">
        <Image
          src={item.imageUrl}
          alt={item.productName}
          width={80}
          height={80}
          className="h-full w-full object-cover"
        />
      </div>
      <div className="flex flex-1 flex-col">
        <div className="flex justify-between">
          <div>
            <h3 className="text-sm font-medium text-gray-900">{item.productName}</h3>
            <p className="mt-0.5 text-xs text-gray-500">{item.variantName}</p>
          </div>
          <p className="text-sm font-semibold text-gray-900">{formatPrice(item.lineTotal, item.currency)}</p>
        </div>
        <div className="mt-auto flex items-center gap-3">
          <select
            value={item.quantity}
            onChange={(e) => updateItem(item.id, Number(e.target.value))}
            className="rounded border border-gray-300 px-2 py-1 text-sm"
          >
            {Array.from({ length: 20 }, (_, i) => (
              <option key={i + 1} value={i + 1}>{i + 1}</option>
            ))}
          </select>
          <button
            onClick={() => removeItem(item.id)}
            className="text-xs text-red-600 hover:text-red-800"
          >
            Remove
          </button>
          {!item.available && (
            <span className="text-xs text-red-500">Out of stock</span>
          )}
        </div>
      </div>
    </div>
  );
}
