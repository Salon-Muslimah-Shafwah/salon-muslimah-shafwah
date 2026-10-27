import { Router } from "express";
import { db } from "./db.js";
import { actor, requireActor, login, logout } from "./auth.js";
import { input, query, resourceId, route } from "./http.js";
import { csvCell } from "./lib/rules.js";
import {
  loginSchema,
  registerSchema,
  profileSchema,
  bookingSchema,
  reservationUpdateSchema,
  saleSchema,
  customerSchema,
  customerFiltersSchema,
  customerStatusSchema,
  treatmentHistorySchema,
  membershipSchema,
  serviceSchema,
  productSchema,
  stockSchema,
  refundSchema,
  settingsSchema,
  tierSchema,
  hoursSchema,
  staffCreateSchema,
  staffUpdateSchema,
} from "./lib/validation.js";
import { getAccount, registerAccount, updateProfile } from "./services/account.js";
import { getStorefront } from "./services/storefront.js";
import {
  getCatalog,
  listServices,
  saveService,
  saveProduct,
  adjustStock,
} from "./services/catalog.js";
import {
  listCustomers,
  getCustomer,
  changeCustomerStatus,
  createCustomer,
  updateCustomer,
  updateMembership,
} from "./services/customers.js";
import { availability } from "./services/availability.js";
import { treatmentHistory } from "./services/treatment-history.js";
import { listReservations, createReservation, updateReservation } from "./services/reservations.js";
import { listSales, getSale, createSale, refundSale } from "./services/sales.js";
import { listStaff, createStaff, updateStaff } from "./services/staff.js";
import { getSettings, saveSettings, saveHours, saveTier } from "./services/settings.js";
import { listAuditLog } from "./services/audit.js";
import { report, exportTransactions } from "./services/reports.js";

export const api = Router();

api.get(
  "/storefront",
  route(() => getStorefront()),
);
api.get(
  "/categories",
  route(() => db.serviceCategory.findMany({ orderBy: { name: "asc" } })),
);
api.get(
  "/services",
  route((request) => listServices(query(request, "categoryId"))),
);
api.post(
  "/register",
  route((request) => registerAccount(input(request, registerSchema))),
);
api.post(
  "/auth/login",
  route((request, response) => login(request, response, input(request, loginSchema))),
);
api.post(
  "/auth/logout",
  route((request, response) => logout(request, response)),
);
api.get(
  "/auth/session",
  route(async (request) => ({ user: await actor(request) })),
);

api.get(
  "/me",
  route(async (request) => getAccount(await requireActor(request))),
);
api.patch(
  "/me",
  route(async (request) =>
    updateProfile(await requireActor(request), input(request, profileSchema)),
  ),
);
api.get(
  "/catalog",
  route(async (request) => getCatalog(await requireActor(request))),
);

api.get(
  "/availability",
  route(async (request) => {
    const user = await requireActor(request);
    const raw = request.query.serviceId;
    const ids = bookingSchema.shape.serviceIds.parse(typeof raw === "string" ? [raw] : raw);
    return availability(user, query(request, "day") ?? "", ids, query(request, "staffId"));
  }),
);
api.get(
  "/reservations",
  route(async (request) => listReservations(await requireActor(request), query(request, "day"))),
);
api.post(
  "/reservations",
  route(async (request) =>
    createReservation(await requireActor(request), input(request, bookingSchema)),
  ),
);
api.patch(
  "/reservations/:id",
  route(async (request) => {
    const user = await requireActor(request);
    const id = resourceId(request);
    const data = input(request, reservationUpdateSchema);
    return "status" in data
      ? updateReservation(user, id, data.status)
      : updateReservation(user, id, undefined, new Date(data.startsAt));
  }),
);

api.get(
  "/customers",
  route(async (request) =>
    listCustomers(await requireActor(request), customerFiltersSchema.parse(request.query)),
  ),
);
api.post(
  "/customers",
  route(async (request) =>
    createCustomer(await requireActor(request), input(request, customerSchema)),
  ),
);
api.patch(
  "/customers/:id",
  route(async (request) =>
    updateCustomer(
      await requireActor(request),
      resourceId(request),
      input(request, customerSchema),
    ),
  ),
);
api.get(
  "/customers/:id",
  route(async (request) => getCustomer(await requireActor(request), resourceId(request))),
);
api.get(
  "/customers/:id/treatments",
  route(async (request) =>
    treatmentHistory(
      await requireActor(request),
      resourceId(request),
      treatmentHistorySchema.parse(request.query),
    ),
  ),
);
api.delete(
  "/customers/:id",
  route(async (request) =>
    changeCustomerStatus(await requireActor(request), resourceId(request), false),
  ),
);
api.patch(
  "/customers/:id/status",
  route(async (request) =>
    changeCustomerStatus(
      await requireActor(request),
      resourceId(request),
      input(request, customerStatusSchema).active,
    ),
  ),
);
api.patch(
  "/membership/:id",
  route(async (request) =>
    updateMembership(
      await requireActor(request),
      resourceId(request),
      input(request, membershipSchema),
    ),
  ),
);

api.get(
  "/sales",
  route(async (request) => listSales(await requireActor(request))),
);
api.get(
  "/sales/:id",
  route(async (request) => getSale(await requireActor(request), resourceId(request))),
);
api.post(
  "/sales",
  route(async (request) => createSale(await requireActor(request), input(request, saleSchema))),
);
api.post(
  "/refund/:id",
  route(async (request) =>
    refundSale(
      await requireActor(request),
      resourceId(request),
      input(request, refundSchema).reason,
    ),
  ),
);

api.post(
  "/services",
  route(async (request) => saveService(await requireActor(request), input(request, serviceSchema))),
);
api.patch(
  "/services/:id",
  route(async (request) =>
    saveService(
      await requireActor(request),
      input(request, serviceSchema.partial()),
      resourceId(request),
    ),
  ),
);
api.post(
  "/products",
  route(async (request) => saveProduct(await requireActor(request), input(request, productSchema))),
);
api.patch(
  "/products/:id",
  route(async (request) =>
    saveProduct(
      await requireActor(request),
      input(request, productSchema.partial()),
      resourceId(request),
    ),
  ),
);
api.post(
  "/stock/:id",
  route(async (request) =>
    adjustStock(await requireActor(request), resourceId(request), input(request, stockSchema)),
  ),
);

api.get(
  "/staff",
  route(async (request) => listStaff(await requireActor(request))),
);
api.post(
  "/staff",
  route(async (request) =>
    createStaff(await requireActor(request), input(request, staffCreateSchema)),
  ),
);
api.patch(
  "/staff/:id",
  route(async (request) =>
    updateStaff(
      await requireActor(request),
      resourceId(request),
      input(request, staffUpdateSchema),
    ),
  ),
);
api.get(
  "/settings",
  route(async (request) => getSettings(await requireActor(request))),
);
api.patch(
  "/settings",
  route(async (request) =>
    saveSettings(await requireActor(request), input(request, settingsSchema)),
  ),
);
api.patch(
  "/hours",
  route(async (request) => saveHours(await requireActor(request), input(request, hoursSchema))),
);
api.patch(
  "/tiers/:id",
  route(async (request) =>
    saveTier(
      await requireActor(request),
      resourceId(request),
      input(request, tierSchema).discountBps,
    ),
  ),
);
api.get(
  "/audit",
  route(async (request) => listAuditLog(await requireActor(request))),
);
api.get(
  "/reports",
  route(async (request) => report(await requireActor(request))),
);
api.get(
  "/export",
  route(async (request, response) => {
    const sales = await exportTransactions(await requireActor(request));
    const rows = [
      [
        "Invoice",
        "Waktu UTC",
        "Status",
        "Subtotal",
        "Diskon",
        "Pajak",
        "Total",
        "Waktu refund UTC",
      ],
      ...sales.map((sale) => [
        sale.invoice,
        sale.createdAt.toISOString(),
        sale.status,
        sale.subtotal,
        sale.discount,
        sale.tax,
        sale.total,
        sale.refundedAt?.toISOString() ?? "",
      ]),
    ];
    response
      .type("text/csv")
      .attachment("transaksi-shafwah.csv")
      .send("\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n"));
  }),
);
