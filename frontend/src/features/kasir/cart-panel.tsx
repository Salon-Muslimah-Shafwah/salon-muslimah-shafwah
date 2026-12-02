import { useState, type Dispatch } from "react";
import { CircleAlert, ShoppingBag, Ticket, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Staff } from "@/types/api";
import { cartTotals, type CartAction, type CartLine, type CartState } from "./cart";
import { MoneyInput } from "./money-input";
import { PriceOptions } from "./price-options";
import { priceError, priceLabel, priceTag } from "./pricing";
import { SourceChips } from "./source-chips";
import { StaffSelect } from "./staff-select";

interface CartPanelProps {
  cart: CartState;
  dispatch: Dispatch<CartAction>;
  staff: Staff[];
  showErrors: boolean;
  onPay: () => void;
  /** "sheet" = di dalam drawer/sheet (tablet portrait & HP). */
  variant: "panel" | "sheet";
}

export function CartPanel({ cart, dispatch, staff, showErrors, onPay, variant }: CartPanelProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const { subtotal, discount, total, voucherEstimate } = cartTotals(cart);
  const count = cart.lines.length;

  return (
    <section aria-label="Pesanan" className="flex h-full min-h-0 w-full flex-col bg-card">
      <header
        className={cn(
          "flex h-14 shrink-0 items-center gap-2 border-b px-4",
          variant === "sheet" && "pr-14",
        )}
      >
        <h2 className="text-base leading-none font-semibold">Pesanan</h2>
        <Badge variant={count ? "default" : "secondary"} className="tabular">
          {count} item
        </Badge>
        <Button
          variant="ghost"
          size="sm"
          className="ml-auto text-muted-foreground"
          disabled={!count}
          onClick={() => setConfirmClear(true)}
        >
          Kosongkan
        </Button>
      </header>

      {variant === "sheet" && (
        <div className="shrink-0 border-b px-4 py-3 md:hidden">
          <SourceChips
            value={cart.source}
            onChange={(source) => dispatch({ type: "setSource", source })}
          />
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {count ? (
          <ul>
            {cart.lines.map((line) => (
              <CartLineRow
                key={line.key}
                line={line}
                staff={staff}
                showErrors={showErrors}
                dispatch={dispatch}
              />
            ))}
          </ul>
        ) : (
          <div className="flex h-full min-h-48 flex-col items-center justify-center gap-3 px-8 text-center">
            <span
              aria-hidden
              className="inline-flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground"
            >
              <ShoppingBag className="size-5" />
            </span>
            <p className="text-sm text-muted-foreground">Pilih menu dari katalog untuk mulai.</p>
          </div>
        )}
      </div>

      <footer className="shrink-0 space-y-3 border-t px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {cart.voucher && (
          <div className="space-y-1.5 text-sm">
            <p className="flex justify-between gap-3 text-muted-foreground">
              <span>Subtotal</span>
              <span className="tabular">{formatRupiah(subtotal)}</span>
            </p>
            <div className="flex items-center gap-2 rounded-md bg-brand-pink-soft px-3 py-2 text-brand-pink-hover">
              <Ticket className="size-4 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 truncate font-medium">{cart.voucher.name}</span>
              <span className="font-semibold tabular">
                {voucherEstimate?.ok ? `− ${formatRupiah(discount)}` : "belum berlaku"}
              </span>
              <Button
                variant="ghost"
                size="icon-xs"
                className="text-brand-pink-hover hover:bg-card"
                onClick={() => dispatch({ type: "removeVoucher" })}
                aria-label="Lepas voucher"
              >
                <X />
              </Button>
            </div>
            {voucherEstimate && !voucherEstimate.ok && (
              <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden />
                {voucherEstimate.reason}
              </p>
            )}
          </div>
        )}
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">Total</p>
            <p className="text-xs text-muted-foreground">
              {cart.voucher
                ? "Estimasi, dihitung ulang server"
                : "Voucher member dipasang dari bar pelanggan"}
            </p>
          </div>
          <p
            className="font-heading text-[28px] leading-none font-bold tracking-tight tabular"
            aria-live="polite"
          >
            {formatRupiah(total)}
          </p>
        </div>
        <Button size="pos" className="w-full" disabled={!count} onClick={onPay}>
          Bayar{count ? ` · ${formatRupiah(total)}` : ""}
        </Button>
      </footer>

      <Dialog open={confirmClear} onOpenChange={setConfirmClear}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Kosongkan pesanan?</DialogTitle>
            <DialogDescription>Semua {count} item akan dihapus dari pesanan ini.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Batal</Button>
            </DialogClose>
            <Button
              variant="destructive"
              onClick={() => {
                dispatch({ type: "clear" });
                setConfirmClear(false);
              }}
            >
              Kosongkan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function CartLineRow({
  line,
  staff,
  showErrors,
  dispatch,
}: {
  line: CartLine;
  staff: Staff[];
  showErrors: boolean;
  dispatch: Dispatch<CartAction>;
}) {
  const { item } = line;
  const tag = priceTag(item);
  const error = priceError(item, line.price);
  const missingStaff = showErrors && !line.staffId;
  const inputId = `${line.key}-price`;

  return (
    <li className="space-y-2.5 border-b px-4 py-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-snug font-medium">{item.title}</p>
          {tag && <p className="text-xs text-muted-foreground">{tag}</p>}
        </div>
        <p className="pt-0.5 text-sm font-semibold tabular">
          {line.price === null ? "—" : formatRupiah(line.price)}
        </p>
        <Button
          variant="ghost"
          size="icon-sm"
          className="-mt-1 -mr-1 text-muted-foreground hover:text-destructive"
          onClick={() => dispatch({ type: "remove", key: line.key })}
          aria-label={`Hapus ${item.title}`}
        >
          <Trash2 />
        </Button>
      </div>

      {item.priceType === "Option" && item.prices.length > 1 && (
        <PriceOptions
          item={item}
          value={line.price}
          onChange={(price) => dispatch({ type: "setPrice", key: line.key, price })}
        />
      )}
      {item.priceType === "Range" && (
        <div className="space-y-1">
          <MoneyInput
            id={inputId}
            aria-label={`Nominal ${item.title}`}
            value={line.price}
            onValueChange={(price) => dispatch({ type: "setPrice", key: line.key, price })}
            aria-invalid={!!error || undefined}
            aria-describedby={`${inputId}-help`}
          />
          <p
            id={`${inputId}-help`}
            className={cn("text-xs", error ? "text-destructive" : "text-muted-foreground")}
          >
            {error ?? `Rentang ${priceLabel(item)}`}
          </p>
        </div>
      )}

      <div className="space-y-1">
        <StaffSelect
          staff={staff}
          value={line.staffId}
          onChange={(staffId) => dispatch({ type: "setStaff", key: line.key, staffId })}
          invalid={missingStaff}
          label={`Stylist untuk ${item.title}`}
        />
        {missingStaff && (
          <p className="flex items-center gap-1.5 text-xs text-destructive">
            <CircleAlert className="size-3.5" aria-hidden />
            Pilih stylist
          </p>
        )}
      </div>
    </li>
  );
}
