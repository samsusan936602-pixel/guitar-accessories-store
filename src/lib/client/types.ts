export interface User {
  id: string;
  email: string;
  name: string;
  role: "customer" | "admin";
  createdAt: string;
}

export interface AuthResult {
  ok: true;
  data: { token: string; user: User };
  requestId: string;
}

export interface Address {
  id: string;
  label?: string;
  recipient: string;
  line1: string;
  line2?: string;
  city: string;
  region?: string;
  postalCode: string;
  countryCode: string;
  isDefault: boolean;
}

export interface AddressInput {
  label?: string;
  recipient: string;
  line1: string;
  line2?: string;
  city: string;
  region?: string;
  postalCode: string;
  countryCode: string;
  isDefault?: boolean;
}

export interface ProductVariant {
  id: string;
  sku: string;
  name: string;
  priceMinor: number;
  currency: string;
  stock: number;
  available: boolean;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  description: string;
  categorySlug: string;
  categoryName: string;
  imageUrl: string;
  images?: string[];
  brand?: string;
  variants: ProductVariant[];
  createdAt: string;
}

export interface ProductListData {
  items: Product[];
  nextCursor: string | null;
  total: number;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  productCount: number;
}

export interface CartItem {
  id: string;
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  priceMinor: number;
  currency: string;
  quantity: number;
  lineTotal: number;
  available: boolean;
  imageUrl: string;
}

export interface Cart {
  items: CartItem[];
  subtotalMinor: number;
  currency: string;
  itemCount: number;
}

export interface CheckoutSessionClientConfig {
  clientSecret: string;
  publishableKey: string;
}

export interface CheckoutSessionStatus {
  status: "open" | "complete" | "expired";
  paymentStatus: "paid" | "unpaid" | "no_payment_required";
  orderId: string | null;
}

export interface Order {
  id: string;
  status: "PENDING" | "CONFIRMED" | "SHIPPED" | "DELIVERED" | "CANCELLED";
  currency: string;
  subtotalMinor: number;
  totalMinor: number;
  itemCount: number;
  createdAt: string;
}

export interface OrderItem {
  id: string;
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  priceMinor: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderDetail extends Order {
  items: OrderItem[];
  shippingAddress: Address;
  note?: string;
}

export interface AdminProduct extends Product {
  updatedAt: string;
}

export interface AdminProductVariantInput {
  id?: string;
  sku: string;
  name: string;
  priceMinor: number;
  stock: number;
}

export interface AdminProductInput {
  name: string;
  slug: string;
  description: string;
  categorySlug: string;
  imageUrl: string;
  images?: string[];
  brand?: string;
  variants: AdminProductVariantInput[];
}

export interface AdminOrder extends Order {
  user: { id: string; email: string; name: string };
}

export interface AdminOrderDetail extends AdminOrder {
  items: OrderItem[];
  shippingAddress: Address;
  note?: string;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: "customer" | "admin";
  orderCount: number;
  createdAt: string;
}

export interface PaginatedList<T> {
  items: T[];
  nextCursor: string | null;
  total: number;
}

export interface ApiError {
  ok: false;
  error: {
    code: string;
    message: string;
    retryable: boolean;
    fields?: { field: string; message: string }[];
  };
  requestId: string;
}

export interface AddressListResult {
  items: Address[];
}

export type ProductSort = "price_asc" | "price_desc" | "newest" | "name_asc";
export type OrderStatus = "PENDING" | "CONFIRMED" | "SHIPPED" | "DELIVERED" | "CANCELLED";
