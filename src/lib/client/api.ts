import type {
  AuthResult,
  Address,
  AddressInput,
  AddressListResult,
  Product,
  ProductListData,
  Category,
  Cart,
  CheckoutSessionClientConfig,
  CheckoutSessionStatus,
  Order,
  OrderDetail,
  AdminProduct,
  AdminProductInput,
  AdminOrder,
  AdminOrderDetail,
  AdminUser,
  User,
  ApiError,
  ProductSort,
  OrderStatus,
} from "./types";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

interface ApiResponse<T> {
  ok: true;
  data: T;
  requestId: string;
}

interface ApiErrorResponse {
  ok: false;
  error: { code: string; message: string; retryable: boolean; fields?: { field: string; message: string }[] };
  requestId: string;
}

type ApiResult<T> = ApiResponse<T> | ApiErrorResponse;

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("auth_token");
}

function authHeaders(): Record<string, string> {
  const token = getToken();
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (token) h["Authorization"] = `Bearer ${token}`;
  return h;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { ...authHeaders(), ...init?.headers },
  });
  // 204 No Content or empty body: nothing to parse
  if (res.status === 204) {
    if (!res.ok) throw new Error(`Request failed (${res.status})`);
    return undefined as T;
  }
  const text = await res.text();
  if (!text) {
    if (!res.ok) throw new Error(`Request failed (${res.status})`);
    return undefined as T;
  }
  let body: ApiResult<T>;
  try {
    body = JSON.parse(text) as ApiResult<T>;
  } catch {
    throw new Error(`Invalid response from server (${res.status})`);
  }
  if (!body.ok) throw new Error(body.error.message);
  return (body as ApiResponse<T>).data;
}

// ─── Auth ───
export async function login(email: string, password: string) {
  const data = await request<{ token: string; user: User }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  if (typeof window !== "undefined") localStorage.setItem("auth_token", data.token);
  return data;
}

export async function register(email: string, password: string, name: string) {
  const data = await request<{ token: string; user: User }>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password, name }),
  });
  if (typeof window !== "undefined") localStorage.setItem("auth_token", data.token);
  return data;
}

export async function logout() {
  try {
    await request<void>("/api/auth/logout", { method: "POST" });
  } finally {
    if (typeof window !== "undefined") localStorage.removeItem("auth_token");
  }
}

export async function getCurrentUser() {
  return request<User>("/api/auth/me");
}

// ─── Profile ───
export async function getProfile() {
  return request<User>("/api/users/profile");
}

export async function updateProfile(data: { name?: string; email?: string }) {
  return request<User>("/api/users/profile", { method: "PATCH", body: JSON.stringify(data) });
}

// ─── Addresses ───
export async function listAddresses() {
  return request<{ items: Address[] }>("/api/users/addresses");
}

export async function createAddress(data: AddressInput) {
  return request<Address>("/api/users/addresses", { method: "POST", body: JSON.stringify(data) });
}

export async function updateAddress(id: string, data: AddressInput) {
  return request<Address>(`/api/users/addresses/${id}`, { method: "PATCH", body: JSON.stringify(data) });
}

export async function deleteAddress(id: string) {
  await request<void>(`/api/users/addresses/${id}`, { method: "DELETE" });
}

// ─── Products ───
export interface ListProductsParams {
  cursor?: string;
  limit?: number;
  category?: string;
  q?: string;
  sort?: ProductSort;
  minPrice?: number;
  maxPrice?: number;
}

export async function listProducts(params: ListProductsParams = {}) {
  const sp = new URLSearchParams();
  if (params.cursor) sp.set("cursor", params.cursor);
  if (params.limit) sp.set("limit", String(params.limit));
  if (params.category) sp.set("category", params.category);
  if (params.q) sp.set("q", params.q);
  if (params.sort) sp.set("sort", params.sort);
  if (params.minPrice !== undefined) sp.set("minPrice", String(params.minPrice));
  if (params.maxPrice !== undefined) sp.set("maxPrice", String(params.maxPrice));
  return request<ProductListData>(`/api/products?${sp.toString()}`);
}

export async function getProduct(slug: string) {
  return request<Product>(`/api/products/${slug}`);
}

// ─── Categories ───
export async function listCategories() {
  return request<{ items: Category[] }>("/api/categories");
}

// ─── Cart ───
export async function getCart() {
  return request<Cart>("/api/cart");
}

export async function addToCart(variantId: string, quantity: number) {
  return request<Cart>("/api/cart/items", {
    method: "POST",
    body: JSON.stringify({ variantId, quantity }),
  });
}

export async function updateCartItem(itemId: string, quantity: number) {
  return request<Cart>(`/api/cart/items/${itemId}`, {
    method: "PATCH",
    body: JSON.stringify({ quantity }),
  });
}

export async function removeCartItem(itemId: string) {
  return request<Cart>(`/api/cart/items/${itemId}`, { method: "DELETE" });
}

export async function clearCart() {
  return request<Cart>("/api/cart/clear", { method: "POST" });
}

// ─── Checkout ───
export async function createCheckoutSession() {
  return request<CheckoutSessionClientConfig>(
    "/api/checkout/session",
    { method: "POST" },
  );
}

export async function getCheckoutSessionStatus(sessionId: string) {
  return request<CheckoutSessionStatus>(
    `/api/checkout/session/${encodeURIComponent(sessionId)}`,
  );
}

// ─── Orders ───
export async function listOrders(cursor?: string) {
  const sp = new URLSearchParams();
  if (cursor) sp.set("cursor", cursor);
  return request<{ items: Order[]; nextCursor: string | null; total: number }>(`/api/orders?${sp.toString()}`);
}

export async function createOrder(shippingAddressId: string, note?: string) {
  return request<Order>("/api/orders", {
    method: "POST",
    headers: { "Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify({ shippingAddressId, note }),
  });
}

export async function getOrder(orderId: string) {
  return request<OrderDetail>(`/api/orders/${orderId}`);
}

// ─── Admin ───
export async function adminListProducts(cursor?: string, q?: string) {
  const sp = new URLSearchParams();
  if (cursor) sp.set("cursor", cursor);
  if (q) sp.set("q", q);
  return request<{ items: AdminProduct[]; nextCursor: string | null; total: number }>(`/api/admin/products?${sp.toString()}`);
}

export async function adminGetProduct(productId: string) {
  return request<AdminProduct>(`/api/admin/products/${productId}`);
}

export async function adminCreateProduct(data: AdminProductInput) {
  return request<AdminProduct>("/api/admin/products", { method: "POST", body: JSON.stringify(data) });
}

export async function adminUpdateProduct(productId: string, data: AdminProductInput) {
  return request<AdminProduct>(`/api/admin/products/${productId}`, { method: "PATCH", body: JSON.stringify(data) });
}

export async function adminDeleteProduct(productId: string) {
  await request<void>(`/api/admin/products/${productId}`, { method: "DELETE" });
}

export async function adminListOrders(cursor?: string, status?: OrderStatus, q?: string) {
  const sp = new URLSearchParams();
  if (cursor) sp.set("cursor", cursor);
  if (status) sp.set("status", status);
  if (q) sp.set("q", q);
  return request<{ items: AdminOrder[]; nextCursor: string | null; total: number }>(`/api/admin/orders?${sp.toString()}`);
}

export async function adminGetOrder(orderId: string) {
  return request<AdminOrderDetail>(`/api/admin/orders/${orderId}`);
}

export async function adminUpdateOrder(orderId: string, status: OrderStatus) {
  return request<AdminOrderDetail>(`/api/admin/orders/${orderId}`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export async function adminListUsers(cursor?: string, q?: string) {
  const sp = new URLSearchParams();
  if (cursor) sp.set("cursor", cursor);
  if (q) sp.set("q", q);
  return request<{ items: AdminUser[]; nextCursor: string | null; total: number }>(`/api/admin/users?${sp.toString()}`);
}
