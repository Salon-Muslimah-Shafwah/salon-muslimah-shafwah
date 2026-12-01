/** Tipe respons backend (lihat backend/docs/openapi.json). ID bigint dikirim sebagai string. */
export type Id = string;

export type PriceType = "Fixed" | "Option" | "Range";

export interface Admin {
  id: Id;
  name: string;
  username: string;
  phoneNumber: string | null;
}

export interface Category {
  id: Id;
  title: string;
  subTitle: string | null;
  notes: string | null;
}

export interface Treatment {
  id: Id;
  title: string;
  active: boolean;
  categoryId: Id | null;
  priceType: PriceType | null;
  prices: number[] | null;
  staffCommissionType: string | null;
  staffCommissionValue: number | null;
}

export interface TreatmentPackage {
  id: Id;
  title: string;
  active: boolean;
  price: number;
  categoryId: Id | null;
  items: { packageId: Id; treatmentId: Id; treatment: Treatment }[];
}

export interface Catalog {
  treatments: Treatment[];
  categories: Category[];
  packages: TreatmentPackage[];
}

export interface Staff {
  id: Id;
  name: string;
  active: boolean | null;
  phoneNumber: string | null;
  role: string | null;
}

export interface Customer {
  id: Id;
  name: string;
  address: string;
  phoneNumber: string;
  birthDate: string | null;
  lastVisitDate: string;
  visitCount: number;
  totalVisitCount: number;
}

export interface Page<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}
