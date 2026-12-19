import {
  CalendarClock,
  Check,
  CheckCheck,
  CircleX,
  Clock,
  Globe,
  Hourglass,
  MapPin,
  MessageCircle,
  MessageCircleX,
  NotebookPen,
  Phone,
  Receipt,
  ShoppingBag,
  MessagesSquare,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatRupiah, maskPhone } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Appointment, AppointmentSource } from "@/types/api";
import { inQueue, messageSummary } from "@/features/whatsapp/whatsapp";
import { SOURCE_LABEL, STATUS_BADGE, STATUS_LABEL, timeLabel, whatsappLink } from "./appointment";

const SOURCE_ICON: Record<AppointmentSource, LucideIcon> = {
  FORM: Globe,
  CHATBOT: MessagesSquare,
  WHATSAPP: MessageCircle,
  GOOGLE_MAPS: MapPin,
  PHONE: Phone,
};

function WhatsappButton({ appointment }: { appointment: Appointment }) {
  return (
    <Button variant="outline" asChild>
      <a href={whatsappLink(appointment)} target="_blank" rel="noopener noreferrer">
        <MessageCircle />
        <span>
          <span className="sr-only">Hubungi via </span>WhatsApp
        </span>
      </a>
    </Button>
  );
}

/** Kartu satu reservasi (mockup 07): jam besar, pelanggan, layanan, stylist, dan aksi per status. */
export function AppointmentCard({
  appointment,
  busy,
  onConfirm,
  onCustomerConfirmed,
  onReschedule,
  onCancel,
  onStart,
}: {
  appointment: Appointment;
  busy: boolean;
  onConfirm: () => void;
  /** Pelanggan memastikan lewat chat atau telepon. */
  onCustomerConfirmed: () => void;
  onReschedule: () => void;
  onCancel: () => void;
  onStart: () => void;
}) {
  const { status } = appointment;
  const SourceIcon = SOURCE_ICON[appointment.source];
  const muted = status === "CANCELLED";
  const inactive = appointment.items.filter((item) => !item.active).length;
  const { whatsapp } = appointment;
  const open = status === "NEW" || status === "CONFIRMED";
  const waitingCustomer = appointment.customerConfirmation === "PENDING";
  const undelivered = whatsapp?.status === "FAILED" || whatsapp?.status === "SKIPPED";

  return (
    <article
      aria-label={`${appointment.code} ${appointment.customerName} pukul ${timeLabel(appointment.time)}`}
      className={cn(
        "flex flex-col overflow-hidden rounded-xl border bg-card shadow-xs sm:flex-row",
        muted && "border-dashed bg-transparent shadow-none",
      )}
    >
      <div
        className={cn(
          "flex items-center gap-3 px-4 py-3 sm:w-36 sm:shrink-0 sm:flex-col sm:items-start sm:gap-1.5 sm:px-5 sm:py-5",
          status === "NEW" && "bg-warning/10",
          status === "CONFIRMED" && "bg-accent",
          status === "DONE" && "bg-muted",
          muted && "border-b sm:border-r sm:border-b-0",
        )}
      >
        <p
          className={cn(
            " text-2xl leading-none font-semibold tabular sm:text-[1.75rem]",
            muted && "text-muted-foreground line-through decoration-1",
          )}
        >
          {timeLabel(appointment.time)}
        </p>
        <p className="text-xs text-muted-foreground tabular">{appointment.code}</p>
        <Badge
          variant={STATUS_BADGE[status]}
          className={cn("ml-auto sm:mt-1.5 sm:ml-0", !muted && "bg-card")}
        >
          {STATUS_LABEL[status]}
        </Badge>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3
            className={cn("text-lg leading-tight font-semibold", muted && "text-muted-foreground")}
          >
            {appointment.customerName}
          </h3>
          {appointment.customerId ? (
            <Badge variant="secondary">Pelanggan terdaftar</Badge>
          ) : (
            <Badge variant="outline">Pelanggan baru</Badge>
          )}
          <span className="inline-flex items-center gap-1 px-1 py-0.5 text-xs text-muted-foreground">
            <SourceIcon className="size-3.5" aria-hidden />
            {SOURCE_LABEL[appointment.source]}
          </span>
        </div>

        <dl className="grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-[auto_1fr]">
          <dt className="sr-only">Layanan</dt>
          <dd className="flex items-start gap-2 sm:col-span-2">
            <ShoppingBag className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span>
              {appointment.items.map((item, index) => (
                <span key={`${item.treatmentType}-${item.refId}`}>
                  {index > 0 && " + "}
                  <span className={cn(!item.active && "text-muted-foreground line-through")}>
                    {item.title}
                  </span>
                </span>
              ))}
              {inactive > 0 && (
                <span className="ml-1 text-xs text-warning">({inactive} sudah nonaktif)</span>
              )}
            </span>
          </dd>
          <dt className="sr-only">Stylist dan kontak</dt>
          <dd className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground sm:col-span-2">
            <span className="inline-flex items-center gap-2">
              <UserRound className="size-4 shrink-0" aria-hidden />
              Stylist: {appointment.staff?.name ?? "bebas"}
            </span>
            <span className="inline-flex items-center gap-2 tabular">
              <Phone className="size-4 shrink-0" aria-hidden />
              {maskPhone(appointment.phoneNumber)}
            </span>
          </dd>
          {appointment.notes && (
            <>
              <dt className="sr-only">Catatan</dt>
              <dd className="flex items-start gap-2 sm:col-span-2">
                <NotebookPen className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="italic">“{appointment.notes}”</span>
              </dd>
            </>
          )}
          {status === "CANCELLED" && appointment.cancelReason && (
            <>
              <dt className="sr-only">Alasan</dt>
              <dd className="flex items-start gap-2 text-muted-foreground sm:col-span-2">
                <CircleX className="mt-0.5 size-4 shrink-0" aria-hidden />
                Dibatalkan: {appointment.cancelReason}
              </dd>
            </>
          )}
          {status === "DONE" && appointment.transaction && (
            <>
              <dt className="sr-only">Transaksi</dt>
              <dd className="flex items-start gap-2 text-success sm:col-span-2">
                <Receipt className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span className="tabular">
                  Dibayar {formatRupiah(appointment.transaction.actualPrice)} · TRX-
                  {appointment.transaction.date.slice(0, 10).replaceAll("-", "")}-
                  {appointment.transaction.id.padStart(4, "0")}
                </span>
              </dd>
            </>
          )}
          {open && appointment.customerConfirmation && (
            <>
              <dt className="sr-only">Konfirmasi pelanggan</dt>
              <dd
                className={cn(
                  "flex items-start gap-2 sm:col-span-2",
                  waitingCustomer ? "text-warning" : "text-success",
                )}
              >
                {waitingCustomer ? (
                  <Hourglass className="mt-0.5 size-4 shrink-0" aria-hidden />
                ) : (
                  <Check className="mt-0.5 size-4 shrink-0" aria-hidden />
                )}
                {waitingCustomer ? "Pelanggan belum konfirmasi" : "Pelanggan sudah konfirmasi"}
              </dd>
            </>
          )}
          {whatsapp && (
            <>
              <dt className="sr-only">Pesan WhatsApp</dt>
              <dd
                className={cn(
                  "flex items-start gap-2 sm:col-span-2",
                  whatsapp.status === "SENT" && "text-success",
                  whatsapp.status === "FAILED" && "text-destructive",
                  (inQueue(whatsapp) || whatsapp.status === "SKIPPED") && "text-muted-foreground",
                )}
              >
                {inQueue(whatsapp) ? (
                  <Clock className="mt-0.5 size-4 shrink-0" aria-hidden />
                ) : whatsapp.status === "SENT" ? (
                  <CheckCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
                ) : (
                  <MessageCircleX className="mt-0.5 size-4 shrink-0" aria-hidden />
                )}
                {messageSummary(whatsapp)}
              </dd>
            </>
          )}
        </dl>

        {status === "CANCELLED" && undelivered && (
          <div className="mt-auto border-t pt-3">
            <WhatsappButton appointment={appointment} />
          </div>
        )}
        {open && (
          <div className="mt-auto flex flex-wrap gap-2 border-t pt-3">
            {status === "NEW" ? (
              <Button onClick={onConfirm} disabled={busy}>
                <Check />
                Konfirmasi
              </Button>
            ) : (
              <Button onClick={onStart} disabled={busy}>
                <ShoppingBag />
                Mulai Transaksi
              </Button>
            )}
            <WhatsappButton appointment={appointment} />
            {waitingCustomer && (
              <Button variant="outline" onClick={onCustomerConfirmed} disabled={busy}>
                <CheckCheck />
                Pelanggan sudah konfirmasi
              </Button>
            )}
            <Button variant="outline" onClick={onReschedule} disabled={busy}>
              <CalendarClock />
              Ubah Jadwal
            </Button>
            <Button
              variant="ghost"
              className="text-muted-foreground hover:text-destructive"
              onClick={onCancel}
              disabled={busy}
            >
              {status === "NEW" ? "Tolak" : "Batalkan"}
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}
