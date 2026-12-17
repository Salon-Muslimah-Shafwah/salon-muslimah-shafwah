import { useState } from "react";
import { Link } from "react-router";
import { Cake, CircleAlert, LoaderCircle, Ticket } from "lucide-react";
import { toast } from "sonner";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import { issueBirthdayVoucher } from "@/features/member/api";
import {
  birthdayOffset,
  birthdayRelative,
  formatBirthday,
  todayJakarta,
} from "@/features/member/birthday";
import { errorMessage } from "@/lib/errors";
import { formatDate, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { BirthdayVoucherStatus, Customer } from "@/types/api";
import type { CartLine } from "./cart";
import {
  BIRTHDAY_TEMPLATE_NAME,
  estimateVoucherDiscount,
  shortVoucherCode,
  toAppliedVoucher,
  voucherCovers,
  voucherLastDay,
  voucherValueLabel,
  type AppliedVoucher,
} from "./voucher";

/** Selisih hari dari ulang tahun yang baru lewat (0..-29), atau null di luar masa voucher. */
function recentBirthday(customer: Customer, status: BirthdayVoucherStatus, today: string) {
  if (status.basis !== "birthday" || !customer.birthDate) return null;
  const offset = birthdayOffset(customer.birthDate, today);
  return offset <= 0 && offset > -30 ? offset : null;
}

/** Keterangan di bawah judul: hari ultah, atau sejak kapan jadi member. */
function occasion(customer: Customer, status: BirthdayVoucherStatus, offset: number | null) {
  if (offset !== null && customer.birthDate)
    return `Ulang tahun ${formatBirthday(customer.birthDate, true)} (${birthdayRelative(offset)})`;
  const since = `Member sejak ${status.memberSince ? formatDate(status.memberSince) : "—"}`;
  return status.basis === "anniversary" ? `${since} · tanggal lahir belum diisi` : since;
}

export function BirthdayModal({
  open,
  customer,
  status,
  lines,
  appliedId,
  onApply,
  onRemove,
  onIssued,
  onClose,
}: {
  open: boolean;
  customer: Customer | null;
  /** Status dari server (GET /customers/:id/birthday-voucher). */
  status: BirthdayVoucherStatus | null;
  lines: CartLine[];
  appliedId: string | null;
  onApply: (voucher: AppliedVoucher) => void;
  onRemove: () => void;
  /** Voucher baru terbit: muat ulang status. */
  onIssued: () => void;
  onClose: () => void;
}) {
  const firstName = customer?.name.split(/\s+/)[0] ?? "";
  return (
    <ResponsiveDialog
      open={open && !!customer && !!status}
      onOpenChange={(next) => !next && onClose()}
      title={`Voucher ulang tahun ${firstName}`}
      description="Voucher ulang tahun member"
      hideHeader
      className="sm:max-w-[480px]"
    >
      {open && customer && status && (
        <BirthdayContent
          customer={customer}
          status={status}
          lines={lines}
          appliedId={appliedId}
          onApply={onApply}
          onRemove={onRemove}
          onIssued={onIssued}
          onClose={onClose}
        />
      )}
    </ResponsiveDialog>
  );
}

function BirthdayContent({
  customer,
  status,
  lines,
  appliedId,
  onApply,
  onRemove,
  onIssued,
  onClose,
}: {
  customer: Customer;
  status: BirthdayVoucherStatus;
  lines: CartLine[];
  appliedId: string | null;
  onApply: (voucher: AppliedVoucher) => void;
  onRemove: () => void;
  onIssued: () => void;
  onClose: () => void;
}) {
  const [issuing, setIssuing] = useState(false);
  const today = todayJakarta();
  const { voucher, template } = status;
  const offset = recentBirthday(customer, status, today);

  async function issue() {
    setIssuing(true);
    try {
      await issueBirthdayVoucher(customer.id);
      toast.success("Voucher ulang tahun diterbitkan");
      onIssued();
    } catch (caught) {
      toast.error(errorMessage(caught, "Voucher gagal diterbitkan."));
    } finally {
      setIssuing(false);
    }
  }

  const header = (
    <header className="flex flex-col items-center gap-2 pt-2 text-center">
      <Cake className="size-7 text-brand-pink" aria-hidden />
      <h2 className="font-heading text-2xl font-semibold">
        {offset !== null
          ? `Selamat ulang tahun, ${customer.name}`
          : `Voucher untuk ${customer.name}`}
      </h2>
      <p className="text-sm text-muted-foreground">
        {occasion(customer, status, offset)}
        {` · ${customer.totalVisitCount} kunjungan`}
      </p>
    </header>
  );

  const applied = voucher ? toAppliedVoucher(voucher) : null;
  if (voucher && voucher.status === "ACTIVE" && applied) {
    const estimate = estimateVoucherDiscount(lines, applied);
    const subtotal = lines.reduce((sum, line) => sum + (line.price ?? 0), 0);
    const inUse = appliedId === voucher.id;
    const excluded = [
      ...new Set(
        lines.filter((line) => !voucherCovers(applied, line.item)).map((line) => line.item.title),
      ),
    ];
    return (
      <div className="space-y-5">
        {header}
        <VoucherCard
          value={voucherValueLabel(applied)}
          code={voucher.code}
          lines={[
            `Berlaku s/d ${formatDate(voucherLastDay(voucher.expiresAt))}`,
            applied.minimumTransaction > 0
              ? `Min. transaksi ${formatRupiah(applied.minimumTransaction)} · Aktif`
              : "Tanpa minimal belanja · Aktif",
          ]}
        />
        {lines.length > 0 && estimate.ok ? (
          <p className="text-center text-sm">
            Total sebelum diskon {formatRupiah(subtotal)} →{" "}
            <strong className="tabular">{formatRupiah(subtotal - estimate.discount)}</strong>{" "}
            <span className="text-brand-pink">(hemat {formatRupiah(estimate.discount)})</span>
            {excluded.length > 0 && (
              <span className="mt-1 block text-muted-foreground">
                {excluded.join(", ")} tidak ikut diskon.
              </span>
            )}
          </p>
        ) : (
          <p className="flex items-start gap-2 rounded-md bg-warning/10 px-3 py-2 text-sm">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {lines.length
              ? `${!estimate.ok ? estimate.reason : ""} Voucher tetap bisa dipasang dan berlaku setelah syarat terpenuhi.`
              : "Diskon dihitung setelah menu ditambahkan ke pesanan."}
          </p>
        )}
        <p className="text-center text-xs text-muted-foreground">
          Komisi stylist tetap dihitung dari harga normal.
        </p>
        <div className="space-y-2">
          {inUse ? (
            <>
              <Button size="pos" variant="outline" className="w-full" onClick={onRemove}>
                Lepas Voucher
              </Button>
              <Button variant="ghost" className="w-full" onClick={onClose}>
                Tutup
              </Button>
            </>
          ) : (
            <>
              <Button size="pos" className="w-full" onClick={() => onApply(applied)}>
                Gunakan Voucher
              </Button>
              <Button variant="ghost" className="w-full" onClick={onClose}>
                Lewati, simpan untuk kunjungan berikutnya
              </Button>
            </>
          )}
        </div>
      </div>
    );
  }

  if (status.eligible && template && status.window)
    return (
      <div className="space-y-5">
        {header}
        <VoucherCard
          value={voucherValueLabel(template)}
          lines={[
            `Berlaku s/d ${formatDate(status.window.end)}`,
            template.minimumTransaction > 0
              ? `Min. transaksi ${formatRupiah(template.minimumTransaction)}`
              : "Tanpa minimal belanja",
          ]}
        />
        <p className="text-center text-xs text-muted-foreground">
          Satu voucher ulang tahun per tahun. Kalau tidak dipakai hari ini, tetap bisa dipakai di
          kunjungan berikutnya sampai masa berlakunya habis.
        </p>
        <div className="space-y-2">
          <Button size="pos" className="w-full" disabled={issuing} onClick={() => void issue()}>
            {issuing && <LoaderCircle className="animate-spin" aria-hidden />}
            {issuing ? "Menerbitkan…" : "Terbitkan Voucher"}
          </Button>
          <Button variant="ghost" className="w-full" disabled={issuing} onClick={onClose}>
            Lewati
          </Button>
        </div>
      </div>
    );

  return (
    <div className="space-y-5">
      {header}
      {voucher ? (
        <VoucherCard
          muted
          value={applied ? voucherValueLabel(applied) : "—"}
          code={voucher.code}
          lines={[
            voucher.status === "USED"
              ? `Sudah terpakai${voucher.usedTransactionId ? ` (transaksi #${voucher.usedTransactionId})` : ""}`
              : `Kedaluwarsa ${formatDate(voucherLastDay(voucher.expiresAt))}`,
          ]}
        />
      ) : (
        <p className="rounded-md bg-muted px-4 py-3 text-center text-sm text-muted-foreground">
          {status.reason === "inactive-template"
            ? "Voucher ulang tahun sedang dinonaktifkan."
            : status.reason === "no-template"
              ? "Voucher ulang tahun belum diatur."
              : "Belum masa voucher ulang tahun."}{" "}
          {(status.reason === "inactive-template" || status.reason === "no-template") && (
            <>
              Atur lewat tombol “Atur voucher” di halaman{" "}
              <Link
                to="/member"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Pelanggan
              </Link>
              .
            </>
          )}
        </p>
      )}
      <Button size="pos" variant="outline" className="w-full" onClick={onClose}>
        Tutup
      </Button>
    </div>
  );
}

function VoucherCard({
  value,
  code,
  lines,
  muted,
}: {
  value: string;
  code?: string;
  lines: string[];
  muted?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border border-dashed px-6 py-4 text-center",
        muted
          ? "border-input bg-muted text-muted-foreground"
          : "border-brand-pink/50 bg-brand-pink-soft",
      )}
    >
      <p className="flex items-center justify-center gap-1.5 text-sm font-medium">
        <Ticket className="size-4" aria-hidden />
        {BIRTHDAY_TEMPLATE_NAME}
      </p>
      <p
        className={cn(
          "my-1 font-heading text-4xl font-bold tracking-tight tabular",
          !muted && "text-brand-pink",
        )}
      >
        {value}
      </p>
      {code && <p className="font-mono text-xs">#{shortVoucherCode(code)}</p>}
      {lines.map((line) => (
        <p key={line} className="text-xs text-muted-foreground">
          {line}
        </p>
      ))}
    </div>
  );
}
