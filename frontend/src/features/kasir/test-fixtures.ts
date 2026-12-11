import type { Customer, Sale, SaleItem, Staff, Treatment } from "@/types/api";

export const customer: Customer = {
  id: "2",
  name: "Rahma Lestari",
  address: "Bojonggede, Bogor",
  phoneNumber: "081200000101",
  birthDate: null,
  memberSince: null,
  memberUntil: null,
  birthDateChangedAt: null,
  lastVisitDate: "2026-12-01T14:32:00.000+07:00",
  visitCount: 1,
  totalVisitCount: 1,
};

const staff = (id: string, name: string): Staff => ({
  id,
  name,
  active: true,
  phoneNumber: null,
  role: "Stylist",
});

const treatment = (id: string, title: string, percent: number | null): Treatment => ({
  id,
  title,
  active: true,
  categoryId: "1",
  priceType: "Fixed",
  prices: [0],
  staffCommissionType: "PERCENTAGE",
  staffCommissionValue: percent,
});

function item(id: string, price: number, t: Treatment, s: Staff): SaleItem {
  return {
    id,
    transactionId: "42",
    price,
    treatmentType: "SINGLE",
    treatmentId: t.id,
    treatmentPackageId: null,
    employeeId: s.id,
    commissionPercent: t.staffCommissionValue,
    treatment: t,
    package: null,
    staff: s,
  };
}

/** Contoh brief desain 03: Creambath B 55.000 (Eli), Facial Detox Glow 125.000 (Ningsih), Cat Rambut 150.000 (Yuni). */
export function sampleSale(overrides: Partial<Sale> = {}): Sale {
  return {
    id: "42",
    actualPrice: 330000,
    date: "2026-12-01T14:32:05.000+07:00",
    notes: "Sumber: Walk-in",
    paymentMethod: "CASH",
    customerId: customer.id,
    employeeId: "2",
    voucherDiscountAmount: 0,
    customer,
    staff: staff("2", "Eli"),
    usedVouchers: [],
    items: [
      item("1", 55000, treatment("10", "Creambath B", 10), staff("2", "Eli")),
      item("2", 125000, treatment("11", "Facial Detox Glow", 5), staff("1", "Ningsih")),
      item("3", 150000, treatment("12", "Cat Rambut", 10), staff("3", "Yuni")),
    ],
    ...overrides,
  };
}
