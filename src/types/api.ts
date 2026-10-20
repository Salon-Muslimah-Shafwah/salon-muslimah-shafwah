export type Service = {
  id: string;
  name: string;
  description: string;
  categoryId: string;
  price: number;
  duration: number;
  active: boolean;
  category?: { name: string };
};
export type Product = {
  id: string;
  sku: string;
  name: string;
  price: number;
  cost: number | null;
  stock: number;
  threshold: number;
  active: boolean;
};
export type Tier = { id: string; name: string; discountBps: number };
export type Customer = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  notes: string;
  membership: { tier: Tier; expiresAt: string | null } | null;
  _count: { reservations: number };
};
export type Booking = {
  id: string;
  customerId: string;
  startsAt: string;
  endsAt: string;
  status: string;
  customer: { name: string };
  staff: { user: { name: string } };
  services: { name: string; unitPrice: number; duration: number }[];
  sale: { id: string } | null;
};
export type Sale = {
  id: string;
  invoice: string;
  customerId: string | null;
  customer: { name: string } | null;
  createdAt: string;
  refundedAt: string | null;
  status: string;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  redeemedPoints: number;
  earnedPoints: number;
  membershipName: string | null;
  items: {
    id: string;
    name: string;
    quantity: number;
    unitPrice: number;
    discount: number;
    tax: number;
    total: number;
  }[];
  payments: { kind: string; method: string; amount: number; tendered: number }[];
};
export type Settings = {
  name: string;
  address: string;
  whatsapp: string;
  demoMode: boolean;
  bufferMinutes: number;
  cancellationHours: number;
  taxBps: number;
  earnPerRupiah: number;
  pointValue: number;
};
export type Catalog = {
  services: Service[];
  products: Product[];
  categories: { id: string; name: string }[];
  tiers: Tier[];
  settings: Settings;
};
export type Me = {
  id: string;
  name: string;
  email: string;
  role: string;
  balance: number;
  customer: {
    id: string;
    name: string;
    phone: string;
    membership: { tier: Tier; expiresAt: string | null } | null;
    points: { id: string; amount: number; kind: string; createdAt: string }[];
  } | null;
};
