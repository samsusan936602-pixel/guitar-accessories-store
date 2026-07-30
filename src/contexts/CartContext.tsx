"use client";

import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import type { Cart } from "@/lib/client/types";
import {
  getCart as apiGetCart,
  addToCart as apiAddToCart,
  updateCartItem as apiUpdateCartItem,
  removeCartItem as apiRemoveCartItem,
  clearCart as apiClearCart,
} from "@/lib/client/api";

interface CartState {
  cart: Cart | null;
  loading: boolean;
  error: string | null;
  fetchCart: () => Promise<void>;
  addToCart: (variantId: string, quantity: number) => Promise<void>;
  updateItem: (itemId: string, quantity: number) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  clear: () => Promise<void>;
}

const CartContext = createContext<CartState | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchCart = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiGetCart();
      setCart(data);
    } catch (fetchError) {
      setCart(null);
      setError(
        fetchError instanceof Error
          ? fetchError.message
          : "Unable to load cart",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const addToCart = useCallback(async (variantId: string, quantity: number) => {
    const data = await apiAddToCart(variantId, quantity);
    setCart(data);
    setError(null);
  }, []);

  const updateItem = useCallback(async (itemId: string, quantity: number) => {
    const data = await apiUpdateCartItem(itemId, quantity);
    setCart(data);
    setError(null);
  }, []);

  const removeItem = useCallback(async (itemId: string) => {
    const data = await apiRemoveCartItem(itemId);
    setCart(data);
    setError(null);
  }, []);

  const clear = useCallback(async () => {
    const data = await apiClearCart();
    setCart(data);
    setError(null);
  }, []);

  return (
    <CartContext.Provider value={{ cart, loading, error, fetchCart, addToCart, updateItem, removeItem, clear }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
