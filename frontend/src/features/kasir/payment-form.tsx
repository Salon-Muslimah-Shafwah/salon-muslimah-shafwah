import { useState, type FormEvent } from "react";
import { Banknote, CircleAlert, Info, LoaderCircle, QrCode, Landmark } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { errorMessage, savedSaleId } from "@/lib/errors";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PaymentMethod, Sale } from "@/types/api";
import { cartTotals, type CartState } from "./cart";
import { MoneyInput } from "./money-input";
import { buildSalePayload, changeDue, paymentMethods, quickAmounts } from "./payment";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Alert, AlertDescription } from "@/components/ui/alert";

const methodIcons = { CASH: Banknote, QRIS: QrCode, TRANSFER: Landmark } as const;

export function PaymentForm({
  cart,
  requestKey,
  onBack,
  onSaved,
  onSavingChange,
}: {
  cart: CartState;
  requestKey: string;
  onBack: () => void;
  onSaved: (sale: Sale, received: number | null) => void;
  onSavingChange: (saving: boolean) => void;
}) {
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [received, setReceived] = useState<number | null>(null);
  const [verified, setVerified] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { total, discount, voucherEstimate } = cartTotals(cart);
  const change = changeDue(total, received);
  const cash = method === "CASH";
  const blocker = cash
    ? received === null
      ? "Isi uang diterima."
      : change !== null && change < 0
        ? `Uang diterima kurang ${formatRupiah(-change)}.`
        : null
    : verified
      ? null
      : "Centang konfirmasi mutasi untuk menyimpan.";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (blocker || saving) return;
    setSaving(true);
    onSavingChange(true);
    setError(null);
    try {
      const payload = buildSalePayload(cart, method, verified, requestKey);
      const { data } = await api.post<Sale>("/sales", payload);
      onSaved(data, cash ? received : null);
    } catch (caught) {
      // Percobaan sebelumnya ternyata sudah masuk: tunjukkan struknya, jangan buntu di galat.
      const saleId = savedSaleId(caught);
      const saved = saleId && (await api.get<Sale>(`/sales/${saleId}`).catch(() => null));
      if (saved) {
        toast.warning(errorMessage(caught), { duration: 10_000 });
        onSaved(saved.data, null);
      } else setError(errorMessage(caught, "Transaksi gagal disimpan. Silakan coba lagi."));
    } finally {
      setSaving(false);
      onSavingChange(false);
    }
  }

  const summary = [cart.customer?.name, `${cart.lines.length} item`, cart.source]
    .filter(Boolean)
    .join(" · ");

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 pb-4 md:px-6">
        <p className="text-sm text-muted-foreground">{summary}</p>
        <div className="border-y py-4">
          <p className="text-sm text-muted-foreground">Total tagihan</p>
          <p className="mt-1 text-4xl font-semibold tracking-tight tabular">
            {formatRupiah(total)}
          </p>
          {cart.voucher && voucherEstimate?.ok && (
            <p className="mt-1 text-sm font-medium text-birthday">
              {cart.voucher.name} − {formatRupiah(discount)}
            </p>
          )}
          {cart.voucher && voucherEstimate && !voucherEstimate.ok && (
            <p className="mt-1 text-sm text-muted-foreground">
              {cart.voucher.name} tidak dipakai: {voucherEstimate.reason}
            </p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">
            Total final dihitung ulang oleh server saat disimpan.
          </p>
        </div>

        <RadioGroup
          aria-label="Metode pembayaran"
          className="grid grid-cols-3 gap-2"
          value={method}
          disabled={saving}
          onValueChange={(next) => {
            const option = paymentMethods.find((item) => item.value === next);
            if (!option) return;
            setMethod(option.value);
            setError(null);
          }}
        >
          {paymentMethods.map(({ value, label }) => {
            const Icon = methodIcons[value];
            return (
              <Label
                key={value}
                htmlFor={`bayar-${value}`}
                className="h-12 justify-center gap-2 px-2 font-semibold cursor-pointer rounded-md border bg-card transition-colors hover:bg-accent/50 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent"
              >
                <RadioGroupItem id={`bayar-${value}`} value={value} />
                <Icon className="hidden size-4.5 sm:block" aria-hidden />
                {label}
              </Label>
            );
          })}
        </RadioGroup>

        {cash ? (
          <div className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="cash-received">Uang diterima</Label>
              <MoneyInput
                id="cash-received"
                autoFocus
                className="h-14 text-xl font-semibold md:h-14 md:text-xl"
                value={received}
                onValueChange={setReceived}
                disabled={saving}
                aria-invalid={(change !== null && change < 0) || undefined}
              />
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {quickAmounts(total).map((amount, index) => (
                <Button
                  key={amount}
                  type="button"
                  variant="outline"
                  className="h-11 tabular md:h-11"
                  disabled={saving}
                  aria-pressed={received === amount}
                  onClick={() => setReceived(amount)}
                >
                  {index === 0 ? "Uang pas" : formatRupiah(amount)}
                </Button>
              ))}
            </div>
            <div
              aria-live="polite"
              className={cn(
                "flex items-baseline justify-between border-t pt-3",
                change !== null && change < 0 && "text-destructive",
              )}
            >
              <span className="text-sm font-medium">
                {change !== null && change < 0 ? "Kurang" : "Kembalian"}
              </span>
              <span className="text-2xl font-semibold tracking-tight tabular">
                {change === null ? "—" : formatRupiah(Math.abs(change))}
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="flex gap-2.5 rounded-md bg-info/10 px-4 py-3 text-sm text-foreground">
              <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden />
              Pastikan dana {formatRupiah(total)} sudah masuk di notifikasi{" "}
              {method === "QRIS" ? "QRIS" : "m-banking"} sebelum menyimpan.
            </p>
            <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border bg-card px-4 py-3 transition-colors has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent">
              <Checkbox
                checked={verified}
                disabled={saving}
                onCheckedChange={(checked) => setVerified(checked === true)}
              />
              <span className="text-sm font-medium">Saya sudah cek mutasi masuk</span>
            </label>
          </div>
        )}

        {error && (
          <Alert variant="destructive" role="alert">
            <CircleAlert aria-hidden />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </div>

      <div className="shrink-0 space-y-2 border-t bg-card px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-6">
        {blocker && !saving && (
          <p className="text-center text-xs text-muted-foreground" id="payment-blocker">
            {blocker}
          </p>
        )}
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="pos"
            className="hidden sm:flex"
            disabled={saving}
            onClick={onBack}
          >
            Kembali
          </Button>
          <Button
            type="submit"
            size="pos"
            className="flex-1"
            disabled={!!blocker || saving}
            aria-describedby={blocker ? "payment-blocker" : undefined}
          >
            {saving ? (
              <>
                <LoaderCircle className="animate-spin" aria-hidden />
                Menyimpan transaksi…
              </>
            ) : (
              "Simpan Pembayaran"
            )}
          </Button>
        </div>
      </div>
    </form>
  );
}
