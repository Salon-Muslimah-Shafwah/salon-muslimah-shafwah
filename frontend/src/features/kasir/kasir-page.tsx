import { useEffect, useMemo, useReducer, useState } from "react";
import { CircleAlert, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdmin } from "@/features/auth/session";
import { breakpoints, useMediaQuery } from "@/hooks/use-media-query";
import { useRequest } from "@/hooks/use-request";
import type { Catalog, Customer, Id, Staff } from "@/types/api";
import { findGeneralCustomer, loadKasirData } from "./api";
import { CartBar } from "./cart-bar";
import { CartPanel } from "./cart-panel";
import { cartReducer, cartSubtotal, emptyCart } from "./cart";
import { CatalogPanel } from "./catalog-panel";
import { CustomerPicker } from "./customer-picker";
import { newRequestKey } from "./payment";
import { PaymentDialog } from "./payment-dialog";
import { PriceDialog } from "./price-dialog";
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
  const [cart, dispatch] = useReducer(cartReducer, emptyCart);
  const [pricing, setPricing] = useState<MenuItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [paying, setPaying] = useState(false);
  // Satu kunci idempotensi per transaksi; dipakai ulang saat retry, diganti saat Transaksi Baru.
  const [requestKey, setRequestKey] = useState(newRequestKey);
  const [generalCustomer, setGeneralCustomer] = useState<Customer | null>(null);
  const admin = useAdmin();
  const tablet = useMediaQuery(breakpoints.md);

  const menu = useMemo(() => toMenuItems(catalog), [catalog]);
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const line of cart.lines) map.set(line.item.key, (map.get(line.item.key) ?? 0) + 1);
    return map;
  }, [cart.lines]);
  const total = cartSubtotal(cart.lines);

  // Default pelanggan: "Pelanggan Umum" (walk-in tanpa member).
  useEffect(() => {
    const controller = new AbortController();
    findGeneralCustomer(controller.signal).then(
      (customer) => {
        if (!customer) return;
        setGeneralCustomer(customer);
        dispatch({ type: "setCustomer", customer });
      },
      () => undefined,
    );
    return () => controller.abort();
  }, []);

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
    setShowErrors(false);
    setRequestKey(newRequestKey());
    dispatch({ type: "reset", customer: generalCustomer });
  }

  const cartProps = { cart, dispatch, staff, showErrors, onPay: pay };

  return (
    <div className="flex h-full flex-col overflow-y-auto lg:overflow-hidden">
      <div className="flex shrink-0 flex-col gap-3 border-b bg-card px-4 py-3 md:flex-row md:items-center md:px-6">
        <CustomerPicker
          value={cart.customer}
          onChange={(customer) => dispatch({ type: "setCustomer", customer })}
          invalid={showErrors && !cart.customer}
          className="md:max-w-md md:flex-1"
        />
        <SourceChips
          value={cart.source}
          onChange={(source) => dispatch({ type: "setSource", source })}
          className="hidden min-w-0 md:flex"
        />
      </div>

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

      <PaymentDialog
        open={paying}
        cart={cart}
        total={total}
        requestKey={requestKey}
        cashier={admin.name}
        onClose={() => setPaying(false)}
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
              <Skeleton key={i} className="h-10 w-24 rounded-full" />
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 12 }, (_, i) => (
              <Skeleton key={i} className="h-20" />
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
