import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import {
  CalendarCheck,
  CalendarClock,
  Cake,
  CircleAlert,
  LoaderCircle,
  Scissors,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdmin } from "@/features/auth/session";
import { birthdayVoucherStatus, getCustomer } from "@/features/member/api";
import { birthdayOffset, birthdayRelative, todayJakarta } from "@/features/member/birthday";
import { MemberFormSheet } from "@/features/member/member-form";
import { isMember, membershipStatus, offersBirthdayVoucher } from "@/features/member/membership";
import { MembershipDialog } from "@/features/member/membership-dialog";
import {
  cartLinesFor,
  isOpen,
  STATUS_LABEL,
  timeLabel,
  visitSourceFor,
} from "@/features/reservasi/appointment";
import { getAppointment } from "@/features/reservasi/api";
import { breakpoints, useMediaQuery } from "@/hooks/use-media-query";
import { useRequest } from "@/hooks/use-request";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import type { Catalog, Customer, Id, Staff } from "@/types/api";
import {
  createGeneralCustomer,
  findGeneralCustomer,
  isGeneralCustomer,
  loadKasirData,
} from "./api";
import { BirthdayModal } from "./birthday-modal";
import { CartBar } from "./cart-bar";
import { CartPanel } from "./cart-panel";
import { cartReducer, cartTotals, emptyCart } from "./cart";
import { CatalogPanel } from "./catalog-panel";
import { CustomerPicker } from "./customer-picker";
import { newRequestKey } from "./payment";
import { voucherLastDay } from "./voucher";
import { PaymentDialog } from "./payment-dialog";
import { PriceDialog } from "./price-dialog";
import { clearDraft, readDraft, restoreDraft, writeDraft } from "./draft";
import { defaultPrice, priceError, toMenuItems, type MenuItem } from "./pricing";
import { SourceChips } from "./source-chips";

export function KasirPage() {
  const { state, retry } = useRequest("kasir", loadKasirData);

  if (state.status === "loading") return <KasirSkeleton />;
  if (state.status === "error")
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
        <CircleAlert className="size-8 text-destructive" aria-hidden />
        <p className="max-w-sm text-muted-foreground">{state.message}</p>
        <Button onClick={retry}>Coba lagi</Button>
      </div>
    );
  return <Kasir catalog={state.data.catalog} staff={state.data.staff} />;
}

function Kasir({ catalog, staff }: { catalog: Catalog; staff: Staff[] }) {
  const menu = useMemo(() => toMenuItems(catalog), [catalog]);
  // Pesanan yang belum dibayar di tab ini, misalnya setelah halaman dimuat ulang atau sesi habis.
  // Membuka reservasi ("Mulai Transaksi") selalu mulai dari layanan reservasi itu.
  const location = useLocation();
  const [draft] = useState(() => {
    const saved = new URLSearchParams(location.search).has("reservasi") ? null : readDraft();
    if (!saved) return null;
    const staffIds = new Set(staff.map((member) => member.id));
    return { requestKey: saved.requestKey, ...restoreDraft(saved, menu, staffIds) };
  });
  const [cart, dispatch] = useReducer(cartReducer, draft?.cart ?? emptyCart);
  const [pricing, setPricing] = useState<MenuItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [paying, setPaying] = useState(false);
  const [paid, setPaid] = useState(false);
  // Satu kunci idempotensi per transaksi; dipakai ulang saat retry, diganti saat Transaksi Baru.
  const [requestKey, setRequestKey] = useState(() => draft?.requestKey ?? newRequestKey());
  // undefined = masih dimuat, null = baris Pelanggan Umum belum ada di data.
  const [generalCustomer, setGeneralCustomer] = useState<Customer | null | undefined>(undefined);
  const [birthdayOpen, setBirthdayOpen] = useState(false);
  const [memberFormOpen, setMemberFormOpen] = useState(false);
  const [renewOpen, setRenewOpen] = useState(false);
  const admin = useAdmin();
  const tablet = useMediaQuery(breakpoints.md);
  const navigate = useNavigate();
  const today = todayJakarta();

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const line of cart.lines) map.set(line.item.key, (map.get(line.item.key) ?? 0) + 1);
    return map;
  }, [cart.lines]);
  const { total } = cartTotals(cart);
  // Voucher ulang tahun untuk member (yang sudah berakhir hanya bisa memakai voucher yang sudah
  // terbit); aturan masa voucher dan keanggotaan dihitung server.
  const memberCustomer =
    cart.customer && !isGeneralCustomer(cart.customer) && isMember(cart.customer)
      ? cart.customer
      : null;
  const membership = memberCustomer ? membershipStatus(memberCustomer, today) : null;
  const renewal =
    memberCustomer &&
    membership &&
    (membership.state === "expiring" || membership.state === "expired")
      ? { customer: memberCustomer, expired: membership.state === "expired" }
      : null;
  const [birthdayVersion, setBirthdayVersion] = useState(0);
  const birthday = useRequest(`ultah-${memberCustomer?.id ?? "-"}-${birthdayVersion}`, (signal) =>
    memberCustomer ? birthdayVoucherStatus(memberCustomer.id, signal) : Promise.resolve(null),
  );
  const birthdayStatus = birthday.state.status === "success" ? birthday.state.data : null;
  const birthdayCustomer =
    memberCustomer && birthdayStatus && offersBirthdayVoucher(birthdayStatus)
      ? memberCustomer
      : null;
  // Buka voucher otomatis sekali, saat member yang baru dipilih sedang punya voucher/masa voucher.
  const autoOpenFor = useRef<Id | null>(null);
  useEffect(() => {
    if (!birthdayCustomer || autoOpenFor.current !== birthdayCustomer.id) return;
    autoOpenFor.current = null;
    setBirthdayOpen(true);
  }, [birthdayCustomer]);

  /** Pilih pelanggan; member di masa voucher ulang tahun langsung ditawari voucher. */
  function selectCustomer(customer: Customer) {
    dispatch({ type: "setCustomer", customer });
    autoOpenFor.current = customer.id;
    // Muat ulang status tiap kali dipilih: voucher bisa saja baru terpakai di transaksi sebelumnya.
    setBirthdayVersion((value) => value + 1);
  }

  // Pelanggan awal: member dari "Buat Transaksi" (detail member), atau Pelanggan Umum.
  // "Mulai Transaksi" di Reservasi membuka /kasir?reservasi=<id>.
  const initialCustomerId = (location.state as { customerId?: string } | null)?.customerId;
  const appointmentId = new URLSearchParams(location.search).get("reservasi");
  useEffect(() => {
    const controller = new AbortController();
    findGeneralCustomer(controller.signal).then(
      (customer) => {
        setGeneralCustomer(customer);
        if (customer && !initialCustomerId) dispatch({ type: "fallbackCustomer", customer });
      },
      () => {
        if (!controller.signal.aborted) setGeneralCustomer(null);
      },
    );
    if (initialCustomerId)
      getCustomer(initialCustomerId, controller.signal).then(
        (customer) => {
          selectCustomer(customer);
          navigate(location.pathname, { replace: true, state: null });
        },
        () => {
          if (!controller.signal.aborted) toast.error("Pelanggan tidak ditemukan.");
        },
      );
    if (appointmentId && /^\d+$/.test(appointmentId))
      getAppointment(appointmentId, controller.signal).then(
        (appointment) => {
          navigate(location.pathname, { replace: true, state: null });
          if (!isOpen(appointment.status))
            return void toast.error(
              `Reservasi ${appointment.code} sudah ${STATUS_LABEL[appointment.status].toLowerCase()}.`,
            );
          const { lines, missing } = cartLinesFor(
            appointment,
            menu,
            new Set(staff.map((member) => member.id)),
          );
          dispatch({
            type: "loadAppointment",
            appointment: {
              id: appointment.id,
              code: appointment.code,
              customerName: appointment.customerName,
              time: appointment.time,
            },
            lines,
            source: visitSourceFor(appointment.source),
          });
          if (appointment.customerId)
            getCustomer(appointment.customerId, controller.signal).then(selectCustomer, () => {
              if (!controller.signal.aborted) toast.error("Member reservasi tidak ditemukan.");
            });
          toast.success(`Reservasi ${appointment.code} dimuat`, {
            description: missing.length
              ? `${missing.join(", ")} sudah nonaktif dan tidak dimasukkan.`
              : "Periksa harga dan stylist, lalu lanjutkan pembayaran.",
          });
        },
        () => {
          if (controller.signal.aborted) return;
          toast.error("Reservasi tidak ditemukan.");
          navigate(location.pathname, { replace: true, state: null });
        },
      );
    return () => controller.abort();
    // Hanya saat halaman dibuka.
  }, []);

  useEffect(() => {
    if (paid || !cart.lines.length) clearDraft();
    else writeDraft(cart, requestKey);
  }, [cart, requestKey, paid]);

  useEffect(() => {
    if (!draft) return;
    const notes = [
      draft.removed.length ? `${draft.removed.join(", ")} sudah nonaktif dan dikeluarkan.` : "",
      draft.repriced.length ? `Harga ${draft.repriced.join(", ")} berubah, periksa lagi.` : "",
    ].filter(Boolean);
    if (draft.cart.lines.length || notes.length)
      toast.info("Pesanan yang belum dibayar dilanjutkan", {
        id: "pesanan-dilanjutkan",
        description: notes.join(" ") || "Kosongkan pesanan kalau ini pelanggan baru.",
      });
  }, [draft]);

  /** Pelanggan tanpa member; baris Pelanggan Umum dibuat sekali bila data belum punya. */
  async function chooseGeneral() {
    if (generalCustomer) return void dispatch({ type: "setCustomer", customer: generalCustomer });
    try {
      const customer = (await findGeneralCustomer()) ?? (await createGeneralCustomer());
      setGeneralCustomer(customer);
      dispatch({ type: "setCustomer", customer });
    } catch (error) {
      toast.error(`Pelanggan Umum gagal disiapkan. ${errorMessage(error)}`);
    }
  }

  function add(item: MenuItem, price: number | null, staffId: Id | null) {
    dispatch({ type: "add", item, price, staffId });
    toast.success(`${item.title} ditambahkan`, { duration: 1500 });
  }

  function select(item: MenuItem) {
    const price = defaultPrice(item);
    if (price === null) setPricing(item);
    else add(item, price, null);
  }

  function pay() {
    setShowErrors(true);
    const noStaff = cart.lines.filter((line) => !line.staffId).length;
    const badPrice = cart.lines.filter((line) => priceError(line.item, line.price)).length;
    if (!cart.customer) return void toast.error("Pilih pelanggan terlebih dahulu.");
    if (badPrice) return void toast.error(`Periksa harga ${badPrice} item.`);
    if (noStaff) return void toast.error(`Pilih stylist untuk ${noStaff} item.`);
    setCartOpen(false);
    setPaying(true);
  }

  function startNewTransaction() {
    setPaying(false);
    setPaid(false);
    setShowErrors(false);
    setRequestKey(newRequestKey());
    dispatch({ type: "reset", customer: generalCustomer ?? null });
  }

  const cartProps = { cart, dispatch, staff, showErrors, onPay: pay };

  return (
    <div className="flex h-full flex-col overflow-y-auto lg:overflow-hidden">
      <div className="flex shrink-0 flex-col gap-3 border-b bg-card px-4 py-3 md:px-6 xl:flex-row xl:items-center">
        <CustomerPicker
          value={cart.customer}
          onChange={selectCustomer}
          general={generalCustomer}
          onChooseGeneral={() => void chooseGeneral()}
          onCreateNew={() => setMemberFormOpen(true)}
          invalid={showErrors && !cart.customer}
          className="xl:max-w-md xl:flex-1"
        />
        <SourceChips
          value={cart.source}
          onChange={(source) => dispatch({ type: "setSource", source })}
          className="hidden min-w-0 md:flex"
        />
      </div>
      {!staff.length && (
        <div className="flex shrink-0 items-center gap-3 border-b bg-tone-amber-soft px-4 py-2 text-sm md:px-6">
          <Scissors className="size-4 shrink-0 text-warning" aria-hidden />
          <p className="min-w-0 flex-1">
            <span className="font-medium">Belum ada stylist aktif.</span> Transaksi baru bisa
            dibayar setelah stylist ditambahkan.
          </p>
          <Button variant="outline" className="h-10 md:h-9" asChild>
            <Link to="/stylist">Atur stylist</Link>
          </Button>
        </div>
      )}
      {cart.appointment && (
        <div className="flex shrink-0 items-center gap-3 border-b bg-primary-soft px-4 py-2 text-sm md:px-6">
          <CalendarCheck className="size-4 shrink-0 text-primary" aria-hidden />
          <p className="min-w-0 flex-1">
            Dari reservasi <span className="font-semibold tabular">{cart.appointment.code}</span>
            {" · "}
            {cart.appointment.customerName} · {timeLabel(cart.appointment.time)}
            <span className="hidden text-muted-foreground sm:inline">
              {" "}
              · ditandai selesai setelah dibayar
            </span>
          </p>
          <Button
            variant="ghost"
            className="h-10 text-primary md:h-9"
            onClick={() => dispatch({ type: "detachAppointment" })}
          >
            Lepas
          </Button>
        </div>
      )}
      {renewal && membership && (
        <div
          className={
            renewal.expired
              ? "flex shrink-0 items-center gap-3 border-b bg-muted px-4 py-2 text-sm md:px-6"
              : "flex shrink-0 items-center gap-3 border-b bg-tone-amber-soft px-4 py-2 text-sm md:px-6"
          }
        >
          <CalendarClock
            className={renewal.expired ? "size-4 shrink-0" : "size-4 shrink-0 text-warning"}
            aria-hidden
          />
          <p className="min-w-0 flex-1">
            <span className="font-medium">Keanggotaan {renewal.customer.name.split(/\s+/)[0]}</span>{" "}
            {renewal.expired
              ? "sudah berakhir"
              : membership.daysLeft === 0
                ? "berakhir hari ini"
                : `berakhir ${membership.daysLeft} hari lagi`}
            <span className="hidden text-muted-foreground sm:inline">
              {renewal.expired
                ? ` pada ${formatDate(renewal.customer.memberUntil!)} · benefit member tidak berlaku`
                : ` (${formatDate(renewal.customer.memberUntil!)}) · tawarkan perpanjangan`}
            </span>
          </p>
          <Button variant="outline" className="h-10 md:h-9" onClick={() => setRenewOpen(true)}>
            Perpanjang
          </Button>
        </div>
      )}
      {birthdayCustomer && birthdayStatus && (
        <div className="flex shrink-0 items-center gap-3 border-b bg-brand-pink-soft px-4 py-2 text-sm md:px-6">
          <Cake className="size-4 shrink-0 text-brand-pink-hover" aria-hidden />
          <p className="min-w-0 flex-1">
            <span className="font-medium">{birthdayCustomer.name.split(/\s+/)[0]}</span>{" "}
            {birthdayStatus.voucher?.status === "ACTIVE"
              ? `punya voucher ulang tahun s/d ${formatDate(voucherLastDay(birthdayStatus.voucher.expiresAt))}`
              : birthdayStatus.basis === "birthday" && birthdayCustomer.birthDate
                ? `berulang tahun ${birthdayRelative(birthdayOffset(birthdayCustomer.birthDate, today))}`
                : "genap setahun jadi member"}
            {cart.voucher && <span className="text-brand-pink-hover"> · voucher dipakai</span>}
          </p>
          <Button
            variant="outline"
            className="h-10 border-brand-pink/40 text-brand-pink hover:border-brand-pink md:h-9"
            onClick={() => setBirthdayOpen(true)}
          >
            {cart.voucher
              ? "Lihat voucher"
              : birthdayStatus.voucher?.status === "ACTIVE"
                ? "Gunakan voucher"
                : "Terbitkan voucher"}
          </Button>
        </div>
      )}

      <div className="flex flex-1 lg:min-h-0">
        <CatalogPanel
          menu={menu}
          categories={catalog.categories}
          counts={counts}
          onSelect={select}
        />
        <aside className="hidden shrink-0 border-l lg:flex lg:w-[360px] xl:w-[400px]">
          <CartPanel {...cartProps} variant="panel" />
        </aside>
      </div>

      <CartBar count={cart.lines.length} total={total} onOpen={() => setCartOpen(true)} />

      <Sheet open={cartOpen} onOpenChange={setCartOpen}>
        <SheetContent
          side={tablet ? "right" : "bottom"}
          className={
            tablet
              ? "gap-0 p-0 data-[side=right]:w-[min(440px,90vw)] data-[side=right]:sm:max-w-none"
              : "gap-0 rounded-none p-0 data-[side=bottom]:h-dvh"
          }
        >
          <SheetTitle className="sr-only">Pesanan</SheetTitle>
          <SheetDescription className="sr-only">
            Daftar menu, stylist per item, dan total pembayaran
          </SheetDescription>
          <CartPanel {...cartProps} variant="sheet" />
        </SheetContent>
      </Sheet>

      {renewal && (
        <MembershipDialog
          customer={renewal.customer}
          open={renewOpen}
          onOpenChange={setRenewOpen}
          onSaved={(customer) => {
            dispatch({ type: "setCustomer", customer });
            setBirthdayVersion((value) => value + 1);
          }}
        />
      )}
      <BirthdayModal
        open={birthdayOpen}
        customer={birthdayCustomer}
        status={birthdayStatus}
        lines={cart.lines}
        appliedId={cart.voucher?.id ?? null}
        onApply={(voucher) => {
          dispatch({ type: "applyVoucher", voucher });
          setBirthdayOpen(false);
          toast.success(`${voucher.name} dipasang`);
        }}
        onRemove={() => {
          dispatch({ type: "removeVoucher" });
          setBirthdayOpen(false);
        }}
        onIssued={() => birthday.refresh()}
        onClose={() => setBirthdayOpen(false)}
      />

      <MemberFormSheet
        open={memberFormOpen}
        onOpenChange={setMemberFormOpen}
        onSaved={selectCustomer}
      />

      <PaymentDialog
        open={paying}
        cart={cart}
        requestKey={requestKey}
        cashier={admin.name}
        onClose={() => setPaying(false)}
        onPaid={() => setPaid(true)}
        onFinish={startNewTransaction}
      />

      <PriceDialog
        item={pricing}
        staff={staff}
        onClose={() => setPricing(null)}
        onConfirm={(price, staffId) => {
          if (pricing) add(pricing, price, staffId);
          setPricing(null);
        }}
      />
    </div>
  );
}

function KasirSkeleton() {
  return (
    <div role="status" aria-label="Memuat kasir" className="flex h-full flex-col">
      <div className="border-b bg-card px-4 py-3 md:px-6">
        <Skeleton className="h-14 w-full md:max-w-md" />
      </div>
      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 space-y-3 p-4 md:p-6">
          <Skeleton className="h-10 w-full" />
          <div className="flex gap-2">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-10 w-24" />
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))]">
            {Array.from({ length: 12 }, (_, i) => (
              <Skeleton key={i} className="h-20 rounded-xl" />
            ))}
          </div>
        </div>
        <div className="hidden w-[400px] flex-col items-center justify-center gap-2 border-l bg-card text-muted-foreground lg:flex">
          <LoaderCircle className="size-5 animate-spin" aria-hidden />
          Memuat katalog…
        </div>
      </div>
    </div>
  );
}
