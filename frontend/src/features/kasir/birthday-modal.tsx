import { useState } from "react";
import { Link } from "react-router";
import { Cake, CircleAlert, LoaderCircle, Ticket } from "lucide-react";
import { toast } from "sonner";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { birthdayTemplate, customerVouchers, issueVoucher } from "@/features/member/api";
import {
  birthdayOffset,
  birthdayRelative,
  formatBirthday,
  todayJakarta,
} from "@/features/member/birthday";
import { useRequest } from "@/hooks/use-request";
import { errorMessage } from "@/lib/errors";
import { formatDate, formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Customer, MemberVoucher, VoucherTemplate } from "@/types/api";
import type { CartLine } from "./cart";
import {
  BIRTHDAY_TEMPLATE_NAME,
  estimateVoucherDiscount,
  shortVoucherCode,
  toAppliedVoucher,
  voucherValueLabel,
  type AppliedVoucher,
} from "./voucher";

/** Voucher ulang tahun "tahun ini": diterbitkan dalam 30 hari terakhir. */
const CYCLE_DAYS = 30;

function currentBirthdayVoucher(vouchers: MemberVoucher[], template: VoucherTemplate | null) {
  const since = Date.now() - CYCLE_DAYS * 86_400_000;
  return (
    vouchers
      .filter(
        (voucher) =>
          (template && voucher.templateId === template.id) ||
          voucher.snapshotName === BIRTHDAY_TEMPLATE_NAME,
      )
      .filter((voucher) => new Date(voucher.assignedAt).getTime() >= since)
      .sort((a, b) => b.assignedAt.localeCompare(a.assignedAt))[0] ?? null
  );
}

export function BirthdayModal({
  open,
  customer,
  lines,
  appliedId,
  onApply,
  onRemove,
  onClose,
}: {
  open: boolean;
  customer: Customer | null;
  lines: CartLine[];
  appliedId: string | null;
  onApply: (voucher: AppliedVoucher) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const firstName = customer?.name.split(/\s+/)[0] ?? "";
  return (
    <ResponsiveDialog
      open={open && !!customer}
      onOpenChange={(next) => !next && onClose()}
      title={`Selamat Ulang Tahun, ${firstName}!`}
      description="Voucher ulang tahun member"
      hideHeader
      className="sm:max-w-[480px]"
    >
      {open && customer && (
        <BirthdayContent
          customer={customer}
          lines={lines}
          appliedId={appliedId}
          onApply={onApply}
          onRemove={onRemove}
          onClose={onClose}
        />
      )}
    </ResponsiveDialog>
  );
}

function BirthdayContent({
  customer,
  lines,
  appliedId,
  onApply,
  onRemove,
  onClose,
}: {
  customer: Customer;
  lines: CartLine[];
  appliedId: string | null;
  onApply: (voucher: AppliedVoucher) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const [version, setVersion] = useState(0);
  const [issuing, setIssuing] = useState(false);
  const { state, retry } = useRequest(`birthday-${customer.id}-${version}`, async (signal) => {
    const [vouchers, template] = await Promise.all([
      customerVouchers(customer.id, signal),
      birthdayTemplate(signal),
    ]);
    return { voucher: currentBirthdayVoucher(vouchers, template), template };
  });
  const today = todayJakarta();
  const offset = customer.birthDate ? birthdayOffset(customer.birthDate, today) : 0;

  async function issue(template: VoucherTemplate) {
    setIssuing(true);
    try {
      await issueVoucher(customer.id, template.id);
      toast.success("Voucher ulang tahun diterbitkan");
      setVersion((value) => value + 1);
    } catch (caught) {
      toast.error(errorMessage(caught, "Voucher gagal diterbitkan."));
    } finally {
      setIssuing(false);
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-col items-center gap-2 pt-2 text-center">
        <Cake className="size-7 text-brand-pink" aria-hidden />
        <h2 className="font-heading text-2xl font-semibold">
          Selamat ulang tahun, {customer.name}
        </h2>
        <p className="text-sm text-muted-foreground">
          {customer.birthDate &&
            `Ulang tahun ${formatBirthday(customer.birthDate, true)} (${birthdayRelative(offset)})`}
          {` · ${customer.totalVisitCount} kunjungan`}
        </p>
      </header>

      {state.status === "loading" && (
        <div role="status" aria-label="Memuat voucher" className="space-y-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-12" />
        </div>
      )}
      {state.status === "error" && (
        <div className="space-y-3 text-center">
          <p className="text-sm text-muted-foreground">{state.message}</p>
          <Button onClick={retry}>Coba lagi</Button>
        </div>
      )}
      {state.status === "success" &&
        (() => {
          const { voucher, template } = state.data;
          if (voucher) {
            const applied = toAppliedVoucher(voucher);
            if (voucher.status !== "ACTIVE" || !applied)
              return (
                <>
                  <VoucherCard
                    muted
                    value={applied ? voucherValueLabel(applied) : "—"}
                    code={voucher.code}
                    lines={[
                      voucher.status === "USED"
                        ? `Sudah terpakai${voucher.usedTransactionId ? ` (transaksi #${voucher.usedTransactionId})` : ""}`
                        : `Kedaluwarsa ${formatDate(voucher.expiresAt)}`,
                    ]}
                  />
                  <Button size="pos" variant="outline" className="w-full" onClick={onClose}>
                    Tutup
                  </Button>
                </>
              );
            const estimate = estimateVoucherDiscount(lines, applied);
            const subtotal = lines.reduce((sum, line) => sum + (line.price ?? 0), 0);
            const inUse = appliedId === voucher.id;
            return (
              <>
                <VoucherCard
                  value={voucherValueLabel(applied)}
                  code={voucher.code}
                  lines={[
                    `Berlaku s/d ${formatDate(voucher.expiresAt)}`,
                    `Min. transaksi ${formatRupiah(applied.minimumTransaction)} · Aktif`,
                  ]}
                />
                {lines.length > 0 && estimate.ok ? (
                  <p className="text-center text-sm">
                    Total sebelum diskon {formatRupiah(subtotal)} →{" "}
                    <strong className="tabular">
                      {formatRupiah(subtotal - estimate.discount)}
                    </strong>{" "}
                    <span className="text-brand-pink">
                      (hemat {formatRupiah(estimate.discount)})
                    </span>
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
              </>
            );
          }
          if (!template || !template.active)
            return (
              <>
                <p className="rounded-md bg-muted px-4 py-3 text-center text-sm text-muted-foreground">
                  {template
                    ? "Voucher ulang tahun sedang dinonaktifkan."
                    : "Voucher ulang tahun belum diatur."}{" "}
                  Atur nilainya lewat tombol “Atur Voucher Ulang Tahun” di halaman{" "}
                  <Link
                    to="/member"
                    className="font-medium text-primary underline-offset-4 hover:underline"
                  >
                    Member
                  </Link>
                  .
                </p>
                <Button size="pos" variant="outline" className="w-full" onClick={onClose}>
                  Tutup
                </Button>
              </>
            );
          return (
            <>
              <VoucherCard
                value={voucherValueLabel(template)}
                lines={[
                  `Berlaku ${template.validityDays} hari sejak diterbitkan`,
                  `Min. transaksi ${formatRupiah(template.minimumTransaction)}`,
                ]}
              />
              <div className="space-y-2">
                <Button
                  size="pos"
                  className="w-full"
                  disabled={issuing}
                  onClick={() => void issue(template)}
                >
                  {issuing && <LoaderCircle className="animate-spin" aria-hidden />}
                  {issuing ? "Menerbitkan…" : "Terbitkan Voucher"}
                </Button>
                <Button variant="ghost" className="w-full" disabled={issuing} onClick={onClose}>
                  Lewati
                </Button>
              </div>
            </>
          );
        })()}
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
