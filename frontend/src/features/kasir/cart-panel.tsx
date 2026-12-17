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
import { Card } from "@/components/ui/card";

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
    <section
      aria-label="Pesanan"
      className={cn(
        "flex h-full min-h-0 w-full flex-col overflow-hidden bg-card",
        variant === "panel" && "rounded-xl border shadow-xs",
      )}
    >
      <header
        className={cn(
          "flex h-14 shrink-0 items-center gap-2.5 px-4",
          variant === "sheet" && "pr-14",
        )}
      >
        <h2 className="text-xl leading-none font-semibold">Pesanan</h2>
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

      <div className="shrink-0 border-b border-dashed px-4 pb-3">
        <SourceChips
          value={cart.source}
          onChange={(source) => dispatch({ type: "setSource", source })}
        />
      </div>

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

      <footer className="shrink-0 border-t border-dashed px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {cart.voucher && (
          <div className="space-y-1.5 px-2 pt-1 pb-3 text-sm">
            <p className="flex justify-between gap-3 text-muted-foreground">
              <span>Subtotal</span>
              <span className="tabular">{formatRupiah(subtotal)}</span>
            </p>
            <Card className="flex flex-row items-center gap-2 rounded-lg px-3 py-2 text-birthday shadow-none">
              <Ticket className="size-4 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1 truncate font-medium">{cart.voucher.name}</span>
              <span className="font-semibold tabular">
                {voucherEstimate?.ok ? `− ${formatRupiah(discount)}` : "belum berlaku"}
              </span>
              <Button
                variant="ghost"
                size="icon-xs"
                className="text-birthday hover:bg-card"
                onClick={() => dispatch({ type: "removeVoucher" })}
                aria-label="Lepas voucher"
              >
                <X />
              </Button>
            </Card>
            {voucherEstimate && !voucherEstimate.ok && (
              <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden />
                {voucherEstimate.reason}
              </p>
            )}
          </div>
        )}
        <div
          className={cn(
            "space-y-3 rounded-xl p-3.5 transition-colors duration-150",
            count ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
          )}
        >
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-sm font-medium">Total</p>
              <p className={cn("text-xs tabular", count > 0 && "text-primary-foreground/70")}>
                {cart.voucher ? "Estimasi, dihitung ulang server" : `${count} item`}
              </p>
            </div>
            <p
              className="text-[2rem] leading-none font-semibold whitespace-nowrap tabular"
              aria-live="polite"
            >
              {formatRupiah(total)}
            </p>
          </div>
          <Button
            size="pos"
            className="w-full bg-background text-foreground hover:bg-accent disabled:bg-card/60"
            disabled={!count}
            onClick={onPay}
          >
            Bayar
          </Button>
        </div>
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
    <li className="space-y-2.5 border-b border-dashed px-4 py-3.5 last:border-b-0">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[15px] leading-snug font-semibold">{item.title}</p>
          {tag && <p className="text-xs text-muted-foreground">{tag}</p>}
        </div>
        <p className="text-base leading-snug font-semibold tabular">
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
