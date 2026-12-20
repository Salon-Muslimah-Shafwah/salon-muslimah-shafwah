import { Router } from "express";
import { db } from "./db.js";
import { actor, requireActor, login, logout } from "./auth.js";
import { input, query, resourceId, route } from "./http.js";
import { csvCell } from "./lib/rules.js";
import * as v from "./lib/validation.js";
import { getAccount, updateProfile } from "./services/account.js";
import { createAdmin, listAdmins, updateAdmin } from "./services/admins.js";
import {
  getCatalog,
  listServices,
  listPackages,
  saveService,
  savePackage,
  saveCategory,
} from "./services/catalog.js";
import {
  listCustomers,
  getCustomer,
  createCustomer,
  updateCustomer,
  startMembership,
  renewMembership,
  endMembership,
  treatmentHistory,
} from "./services/customers.js";
import { getMembershipSettings, updateMembershipSettings } from "./services/membership.js";
import { birthdayVoucherStatus, issueBirthdayVoucher } from "./services/birthday-voucher.js";
import { customerSegments } from "./services/segments.js";
import { listSales, getSale, createSale } from "./services/sales.js";
import { listStaff, saveStaff } from "./services/staff.js";
import {
  listFinance,
  saveFinanceCategory,
  createExpense,
  saveBudget,
  saveRecurringExpense,
  reconcileCash,
} from "./services/finance.js";
import {
  listPayroll,
  savePayrollSetting,
  createPayroll,
  addPayrollAdjustment,
  payPayroll,
  payrollPreview,
} from "./services/payroll.js";
import { listTemplates, saveTemplate, issueVoucher, listVouchers } from "./services/vouchers.js";
import { listAuditLog } from "./services/audit.js";
import { commissions, exportCommissions, exportTransactions, report } from "./services/reports.js";
import { insights } from "./services/insights.js";
import { businessInsight } from "./services/business-insight.js";
import { forecast } from "./services/forecast.js";
import {
  confirmByCustomer,
  createPublicAppointment,
  createStaffAppointment,
  getAppointment,
  getConfirmation,
  markCustomerConfirmed,
  listAppointments,
  publicAppointmentOptions,
  rescheduleAppointment,
  setAppointmentStatus,
} from "./services/appointments.js";
import {
  appointmentCalendar,
  createClosure,
  deleteClosure,
  getAppointmentSettings,
  publicAvailability,
  staffAvailability,
  updateAppointmentSettings,
} from "./services/schedule.js";
import { createClosing, getClosingDay, updateClosing } from "./services/cash-closing.js";
import { askChatbot, chatbotStatus } from "./services/chatbot.js";
import {
  connectWhatsapp,
  disconnectWhatsapp,
  listWhatsappMessages,
  queueTestMessage,
  retryWhatsappMessage,
  updateWhatsappSettings,
  whatsappOverview,
  whatsappQr,
} from "./services/whatsapp.js";
import { rateLimit } from "./rate-limit.js";

export const api = Router();
api.get(
  "/categories",
  route(() => db.treatmentCategory.findMany({ orderBy: { title: "asc" } })),
);
api.get(
  "/services",
  route(async (r) => {
    // Memuat tarif komisi stylist; pelanggan memakai /public/appointment-options.
    await requireActor(r);
    const id = query(r, "categoryId");
    return listServices(id ? BigInt(v.idSchema.parse(id)) : undefined);
  }),
);
api.post(
  "/auth/login",
  route((r, s) => login(r, s, input(r, v.loginSchema))),
);
api.post(
  "/auth/logout",
  route((r, s) => logout(r, s)),
);
api.get(
  "/auth/session",
  route(async (r) => ({ user: await actor(r) })),
);
api.get(
  "/me",
  route(async (r) => getAccount(await requireActor(r))),
);
api.patch(
  "/me",
  route(async (r) => updateProfile(await requireActor(r), input(r, v.accountUpdateSchema))),
);
api.get(
  "/admins",
  route(async (r) => listAdmins(await requireActor(r))),
);
api.post(
  "/admins",
  route(async (r) => createAdmin(await requireActor(r), input(r, v.adminCreateSchema))),
);
api.patch(
  "/admins/:id",
  route(async (r) =>
    updateAdmin(await requireActor(r), resourceId(r), input(r, v.adminUpdateSchema)),
  ),
);
api.get(
  "/catalog",
  route(async (r) => getCatalog(await requireActor(r))),
);
api.post(
  "/categories",
  route(async (r) => saveCategory(await requireActor(r), input(r, v.categorySchema))),
);
api.patch(
  "/categories/:id",
  route(async (r) =>
    saveCategory(await requireActor(r), input(r, v.categorySchema), resourceId(r)),
  ),
);
api.post(
  "/services",
  route(async (r) => saveService(await requireActor(r), input(r, v.treatmentSchema))),
);
api.patch(
  "/services/:id",
  route(async (r) =>
    saveService(await requireActor(r), input(r, v.treatmentSchema), resourceId(r)),
  ),
);
api.get(
  "/packages",
  route(async (r) => listPackages(await requireActor(r))),
);
api.post(
  "/packages",
  route(async (r) => savePackage(await requireActor(r), input(r, v.packageSchema))),
);
api.patch(
  "/packages/:id",
  route(async (r) => savePackage(await requireActor(r), input(r, v.packageSchema), resourceId(r))),
);
api.get(
  "/customers",
  route(async (r) => listCustomers(await requireActor(r), v.customerFiltersSchema.parse(r.query))),
);
api.post(
  "/customers",
  route(async (r) => createCustomer(await requireActor(r), input(r, v.customerCreateSchema))),
);
// Harus sebelum "/customers/:id"; kalau tidak, "segments" terbaca sebagai id.
api.get(
  "/customers/segments",
  route(async (r) =>
    customerSegments(await requireActor(r), v.customerSegmentsSchema.parse(r.query)),
  ),
);
api.get(
  "/customers/:id",
  route(async (r) => getCustomer(await requireActor(r), resourceId(r))),
);
api.patch(
  "/customers/:id",
  route(async (r) =>
    updateCustomer(await requireActor(r), resourceId(r), input(r, v.customerSchema.partial())),
  ),
);
api.post(
  "/customers/:id/membership",
  route(async (r) => startMembership(await requireActor(r), resourceId(r))),
);
api.post(
  "/customers/:id/membership/renew",
  route(async (r) =>
    renewMembership(await requireActor(r), resourceId(r), input(r, v.membershipRenewSchema)),
  ),
);
api.get(
  "/membership/settings",
  route(async (r) => getMembershipSettings(await requireActor(r))),
);
api.patch(
  "/membership/settings",
  route(async (r) =>
    updateMembershipSettings(await requireActor(r), input(r, v.membershipSettingsSchema)),
  ),
);
api.delete(
  "/customers/:id/membership",
  route(async (r) => endMembership(await requireActor(r), resourceId(r))),
);
api.get(
  "/customers/:id/birthday-voucher",
  route(async (r) => birthdayVoucherStatus(await requireActor(r), resourceId(r))),
);
api.post(
  "/customers/:id/birthday-voucher",
  route(async (r) => issueBirthdayVoucher(await requireActor(r), resourceId(r))),
);
api.get(
  "/customers/:id/treatments",
  route(async (r) =>
    treatmentHistory(await requireActor(r), resourceId(r), v.historySchema.parse(r.query)),
  ),
);
api.get(
  "/customers/:id/vouchers",
  route(async (r) => listVouchers(await requireActor(r), resourceId(r))),
);
api.get(
  "/sales",
  route(async (r) => listSales(await requireActor(r), v.historySchema.parse(r.query))),
);
api.get(
  "/sales/:id",
  route(async (r) => getSale(await requireActor(r), resourceId(r))),
);
api.post(
  "/sales",
  route(async (r) => createSale(await requireActor(r), input(r, v.saleSchema))),
);
// Reservasi janji temu (SCRUM-51). Tiga endpoint publik untuk formulir /janji-temu dan chatbot.
api.get(
  "/public/appointment-options",
  route(() => publicAppointmentOptions()),
);
api.get(
  "/public/appointment-availability",
  route((r) => publicAvailability(v.appointmentMonthSchema.parse(r.query))),
);
api.post(
  "/public/appointments",
  route(async (r) => {
    // Dihitung sebelum validasi supaya kiriman tidak valid pun ikut dibatasi.
    await rateLimit(`appointment:${r.ip ?? "unknown"}`, 10);
    return createPublicAppointment(input(r, v.publicAppointmentSchema));
  }),
);
// Tautan konfirmasi pelanggan dari WhatsApp. GET tidak mengubah apa pun: WhatsApp ikut membuka tautan.
api.get(
  "/public/appointment-confirmations/:token",
  route(async (r) => {
    await rateLimit(`confirm:${r.ip ?? "unknown"}`, 60);
    return getConfirmation(v.confirmTokenSchema.parse(r.params.token));
  }),
);
api.post(
  "/public/appointment-confirmations/:token",
  route(async (r) => {
    await rateLimit(`confirm:${r.ip ?? "unknown"}`, 60);
    input(r, v.emptySchema);
    return confirmByCustomer(v.confirmTokenSchema.parse(r.params.token));
  }),
);
// Chatbot di halaman publik: diteruskan ke layanan chatbot-salon, token chatbot tetap di server.
api.get(
  "/public/chat",
  route(() => chatbotStatus()),
);
api.post(
  "/public/chat",
  route(async (r) => {
    await rateLimit(`chat:${r.ip ?? "unknown"}`, 30);
    const { message, sessionId } = input(r, v.publicChatSchema);
    // Chatbot memakai API berbayar: total semua pengunjung dibatasi supaya saldo tidak habis saat ramai.
    await rateLimit(
      "chat-public-total",
      500,
      86_400,
      "Tanya Shafwah sedang penuh. Silakan isi formulir reservasi atau hubungi WhatsApp salon.",
    );
    return askChatbot(message, "public", sessionId);
  }),
);
// Chatbot yang sama untuk kasir. Kuotanya per akun, jadi tidak berebut dengan pelanggan di WiFi salon.
api.post(
  "/chat",
  route(async (r) => {
    const actor = await requireActor(r);
    await rateLimit(`chat-admin:${actor.id}`, 60);
    const { message, sessionId } = input(r, v.publicChatSchema);
    return askChatbot(message, "staff", sessionId);
  }),
);
api.get(
  "/appointments",
  route(async (r) =>
    listAppointments(await requireActor(r), v.appointmentDaySchema.parse(r.query)),
  ),
);
api.get(
  "/appointments/calendar",
  route(async (r) =>
    appointmentCalendar(await requireActor(r), v.appointmentMonthSchema.parse(r.query)),
  ),
);
api.get(
  "/appointments/availability",
  route(async (r) =>
    staffAvailability(await requireActor(r), v.appointmentMonthSchema.parse(r.query)),
  ),
);
api.get(
  "/appointments/settings",
  route(async (r) => getAppointmentSettings(await requireActor(r))),
);
api.patch(
  "/appointments/settings",
  route(async (r) =>
    updateAppointmentSettings(await requireActor(r), input(r, v.appointmentSettingsSchema)),
  ),
);
api.post(
  "/appointments/closures",
  route(async (r) => createClosure(await requireActor(r), input(r, v.appointmentClosureSchema))),
);
api.delete(
  "/appointments/closures/:id",
  route(async (r) => deleteClosure(await requireActor(r), resourceId(r))),
);
api.get(
  "/appointments/:id",
  route(async (r) => getAppointment(await requireActor(r), resourceId(r))),
);
api.post(
  "/appointments",
  route(async (r) =>
    createStaffAppointment(await requireActor(r), input(r, v.staffAppointmentSchema)),
  ),
);
api.post(
  "/appointments/:id/customer-confirmation",
  route(async (r) => {
    const actor = await requireActor(r);
    input(r, v.emptySchema);
    return markCustomerConfirmed(actor, resourceId(r));
  }),
);
api.patch(
  "/appointments/:id",
  route(async (r) =>
    rescheduleAppointment(
      await requireActor(r),
      resourceId(r),
      input(r, v.appointmentScheduleSchema),
    ),
  ),
);
api.patch(
  "/appointments/:id/status",
  route(async (r) =>
    setAppointmentStatus(await requireActor(r), resourceId(r), input(r, v.appointmentStatusSchema)),
  ),
);
// Pesan WhatsApp otomatis: sambungan gateway (scan QR), pengaturan, dan riwayat kirim.
api.get(
  "/whatsapp",
  route(async (r) => whatsappOverview(await requireActor(r))),
);
api.get(
  "/whatsapp/qr",
  route(async (r) => whatsappQr(await requireActor(r))),
);
api.post(
  "/whatsapp/connect",
  route(async (r) => connectWhatsapp(await requireActor(r))),
);
api.post(
  "/whatsapp/disconnect",
  route(async (r) => disconnectWhatsapp(await requireActor(r))),
);
api.patch(
  "/whatsapp/settings",
  route(async (r) =>
    updateWhatsappSettings(await requireActor(r), input(r, v.whatsappSettingsSchema)),
  ),
);
api.post(
  "/whatsapp/test",
  route(async (r) => {
    const actor = await requireActor(r);
    await rateLimit(`whatsapp-test:${actor.id}`, 10);
    return queueTestMessage(actor, input(r, v.whatsappTestSchema));
  }),
);
api.get(
  "/whatsapp/messages",
  route(async (r) =>
    listWhatsappMessages(await requireActor(r), v.whatsappHistorySchema.parse(r.query)),
  ),
);
api.post(
  "/whatsapp/messages/:id/retry",
  route(async (r) => retryWhatsappMessage(await requireActor(r), resourceId(r))),
);
// Tutup Kasir (SCRUM-52): ringkasan hari, tutup sekali per tanggal, koreksi di hari yang sama.
api.get(
  "/cash-closings",
  route(async (r) => getClosingDay(await requireActor(r), v.cashClosingDaySchema.parse(r.query))),
);
api.post(
  "/cash-closings",
  route(async (r) => createClosing(await requireActor(r), input(r, v.cashClosingSchema))),
);
api.patch(
  "/cash-closings/:id",
  route(async (r) =>
    updateClosing(await requireActor(r), resourceId(r), input(r, v.cashClosingUpdateSchema)),
  ),
);
api.get(
  "/staff",
  route(async (r) => listStaff(await requireActor(r))),
);
api.post(
  "/staff",
  route(async (r) => saveStaff(await requireActor(r), input(r, v.staffSchema))),
);
api.patch(
  "/staff/:id",
  route(async (r) => saveStaff(await requireActor(r), input(r, v.staffSchema), resourceId(r))),
);
api.get(
  "/finance",
  route(async (r) => listFinance(await requireActor(r))),
);
api.post(
  "/finance/categories",
  route(async (r) => saveFinanceCategory(await requireActor(r), input(r, v.financeCategorySchema))),
);
api.patch(
  "/finance/categories/:id",
  route(async (r) =>
    saveFinanceCategory(await requireActor(r), input(r, v.financeCategorySchema), resourceId(r)),
  ),
);
api.post(
  "/finance/expenses",
  route(async (r) => createExpense(await requireActor(r), input(r, v.expenseSchema))),
);
api.post(
  "/finance/budgets",
  route(async (r) => saveBudget(await requireActor(r), input(r, v.budgetSchema))),
);
api.patch(
  "/finance/budgets/:id",
  route(async (r) => saveBudget(await requireActor(r), input(r, v.budgetSchema), resourceId(r))),
);
api.post(
  "/finance/recurring",
  route(async (r) => saveRecurringExpense(await requireActor(r), input(r, v.recurringSchema))),
);
api.patch(
  "/finance/recurring/:id",
  route(async (r) =>
    saveRecurringExpense(await requireActor(r), input(r, v.recurringSchema), resourceId(r)),
  ),
);
api.post(
  "/finance/reconciliations",
  route(async (r) => reconcileCash(await requireActor(r), input(r, v.reconciliationSchema))),
);
api.get(
  "/payroll",
  route(async (r) => listPayroll(await requireActor(r))),
);
api.post(
  "/payroll",
  route(async (r) => createPayroll(await requireActor(r), input(r, v.payrollSchema))),
);
api.get(
  "/payroll/preview",
  route(async (r) => payrollPreview(await requireActor(r), v.payrollPreviewSchema.parse(r.query))),
);
api.post(
  "/payroll/settings",
  route(async (r) => savePayrollSetting(await requireActor(r), input(r, v.payrollSettingSchema))),
);
api.patch(
  "/payroll/settings/:id",
  route(async (r) =>
    savePayrollSetting(await requireActor(r), input(r, v.payrollSettingSchema), resourceId(r)),
  ),
);
api.post(
  "/payroll/:id/bonuses",
  route(async (r) =>
    addPayrollAdjustment(
      await requireActor(r),
      resourceId(r),
      input(r, v.payrollAdjustmentSchema),
      "bonus",
    ),
  ),
);
api.post(
  "/payroll/:id/deductions",
  route(async (r) =>
    addPayrollAdjustment(
      await requireActor(r),
      resourceId(r),
      input(r, v.payrollAdjustmentSchema),
      "deduction",
    ),
  ),
);
api.post(
  "/payroll/:id/pay",
  route(async (r) =>
    payPayroll(
      await requireActor(r),
      resourceId(r),
      input(r, v.payrollPaymentSchema).paymentMethod,
    ),
  ),
);
api.get(
  "/voucher-templates",
  route(async (r) => listTemplates(await requireActor(r))),
);
api.post(
  "/voucher-templates",
  route(async (r) => saveTemplate(await requireActor(r), input(r, v.voucherTemplateSchema))),
);
api.patch(
  "/voucher-templates/:id",
  route(async (r) =>
    saveTemplate(await requireActor(r), input(r, v.voucherTemplateSchema), resourceId(r)),
  ),
);
api.post(
  "/vouchers",
  route(async (r) => issueVoucher(await requireActor(r), input(r, v.issueVoucherSchema))),
);
api.get(
  "/audit",
  route(async (r) => listAuditLog(await requireActor(r))),
);
api.get(
  "/reports",
  route(async (r) => report(await requireActor(r), v.periodSchema.parse(r.query))),
);
api.get(
  "/reports/insights",
  route(async (r) => insights(await requireActor(r), v.periodSchema.parse(r.query))),
);
api.get(
  "/reports/forecast",
  route(async (r) => forecast(await requireActor(r))),
);
api.get(
  "/reports/business-insight",
  route(async (r) => {
    await requireActor(r);
    return businessInsight();
  }),
);
api.get(
  "/reports/commissions",
  route(async (r) => commissions(await requireActor(r), v.commissionFiltersSchema.parse(r.query))),
);
api.get(
  "/reports/commissions/export",
  route(async (r, s) => {
    const { range, items } = await exportCommissions(
      await requireActor(r),
      v.commissionFiltersSchema.parse(r.query),
    );
    const day = (date: Date) => date.toISOString().slice(0, 10);
    const rows = [
      [
        "Tanggal",
        "No. Transaksi",
        "Stylist",
        "Menu",
        "Kategori",
        "Harga",
        "Tarif %",
        "Komisi",
        "Catatan",
      ],
      ...items.map((v) => [
        v.tanggal.slice(0, 16).replace("T", " "),
        `TRX-${v.tanggal.slice(0, 10).replaceAll("-", "")}-${v.transaksiId.toString().padStart(4, "0")}`,
        v.stylist,
        v.menu,
        v.kategori,
        v.harga,
        v.persen,
        v.komisi,
        v.persen === null ? "Perlu review: menu tanpa tarif komisi" : "",
      ]),
    ];
    const end = new Date(range.end.getTime() - 86400000);
    s.type("text/csv")
      .attachment(`komisi-shafwah-${day(range.start)}_${day(end)}.csv`)
      .send("\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n"));
  }),
);
api.get(
  "/export",
  route(async (r, s) => {
    const sales = await exportTransactions(await requireActor(r), v.periodSchema.parse(r.query));
    const rows = [
      [
        "ID",
        "Waktu WIB",
        "Pelanggan ID",
        "Staf ID",
        "Metode bayar",
        "Total dibayar",
        "Diskon voucher",
        "Catatan",
      ],
      ...sales.map((v) => [
        v.id,
        v.date.toISOString().replace(/Z$/, "+07:00"),
        v.customerId,
        v.employeeId,
        v.paymentMethod,
        v.actualPrice,
        v.voucherDiscountAmount,
        v.notes,
      ]),
    ];
    s.type("text/csv")
      .attachment("transaksi-shafwah.csv")
      .send("\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n"));
  }),
);
