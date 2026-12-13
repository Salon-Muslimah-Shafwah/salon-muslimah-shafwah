import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import { CalendarCheck, CircleAlert, LoaderCircle, MessageCircle } from "lucide-react";
import { BrandMark, Wordmark } from "@/components/brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PhoneInput } from "@/components/phone-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { chatStatus } from "@/features/chat/api";
import { ChatInvite, PublicChatPanel } from "@/features/chat/public-chat";
import { CheckboxCard, FieldError, FormFailure } from "@/features/menu/form-parts";
import { useRequest } from "@/hooks/use-request";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";
import type { AppointmentOptions, AppointmentReceipt } from "@/types/api";
import {
  appointmentInput,
  dayLabel,
  dayParts,
  emptyDraft,
  estimateLabel,
  FIELD_ORDER,
  isValidPhone,
  shortDayLabel,
  slotPassed,
  timeLabel,
  upcomingDays,
  type AppointmentDraft,
  type DraftErrors,
} from "./appointment";
import { loadOptions, sendPublicAppointment } from "./api";
import { ServicePicker } from "./service-picker";

/** Tanggal yang ditawarkan sebagai chip (formulir menerima sampai `lastDate`). */
const DATE_CHIPS = 14;

const chip =
  "inline-flex items-center justify-center rounded-xl border bg-card text-sm font-medium transition-colors duration-150 hover:border-primary/50 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-border";
const chipOn = "border-primary bg-primary text-primary-foreground hover:border-primary";

/**
 * Formulir reservasi publik (mockup 12) tanpa login. Chatbot menautkan ke `/janji-temu?sumber=chatbot`,
 * atau pelanggan menekan "Isi formulir reservasi" di panel Tanya Shafwah, supaya sumbernya tercatat
 * "Chatbot" di daftar reservasi kasir.
 */
export function PublicReservationPage() {
  const [params] = useSearchParams();
  const [source, setSource] = useState<"FORM" | "CHATBOT">(
    params.get("sumber") === "chatbot" ? "CHATBOT" : "FORM",
  );
  const options = useRequest("janji-temu", loadOptions);
  const chat = useRequest("chat-status", chatStatus);
  const chatEnabled = chat.state.status === "success" && chat.state.data.enabled;
  const [chatOpen, setChatOpen] = useState(false);
  const [receipt, setReceipt] = useState<AppointmentReceipt | null>(null);

  /** Dari panel chat ke formulir: sumber jadi Chatbot, lalu fokus ke kolom nama. */
  function reserveFromChat() {
    setSource("CHATBOT");
    setChatOpen(false);
    setReceipt(null);
    window.setTimeout(() => {
      document.getElementById("rsv-customerName")?.scrollIntoView({ block: "center" });
      document.getElementById("rsv-name")?.focus({ preventScroll: true });
    }, 300);
  }

  useEffect(() => {
    const previous = document.title;
    document.title = "Reservasi Janji Temu · Salon Muslimah Shafwah";
    return () => {
      document.title = previous;
    };
  }, []);

  useEffect(() => {
    if (receipt) window.scrollTo({ top: 0 });
  }, [receipt]);

  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-16 max-w-[640px] items-center justify-between gap-3 px-4">
          <Wordmark />
          <div className="flex items-center gap-2">
            {chatEnabled && (
              <Button variant="outline" size="sm" onClick={() => setChatOpen(true)}>
                <MessageCircle />
                Tanya
              </Button>
            )}
            <span className="rounded-full bg-brand-pink-soft px-3 py-1 text-xs font-medium text-brand-pink">
              Khusus wanita
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[640px] px-4 pt-5 pb-48">
        {receipt ? (
          <Success receipt={receipt} onAgain={() => setReceipt(null)} />
        ) : (
          <>
            <div className="mb-5">
              <h1 className="text-2xl leading-tight font-bold tracking-tight">
                Reservasi Janji Temu
              </h1>
              <p className="mt-1.5 text-muted-foreground">
                Isi data di bawah, admin akan mengonfirmasi jadwal melalui WhatsApp.
              </p>
            </div>
            {chatEnabled && <ChatInvite onOpen={() => setChatOpen(true)} />}
            {options.state.status === "loading" && <FormSkeleton />}
            {options.state.status === "error" && (
              <div className="flex flex-col items-center gap-3 rounded-2xl border bg-card p-8 text-center shadow-card">
                <CircleAlert className="size-8 text-destructive" aria-hidden />
                <p className="text-muted-foreground">{options.state.message}</p>
                <Button onClick={options.retry}>Coba lagi</Button>
              </div>
            )}
            {options.state.status === "success" && (
              <PublicForm options={options.state.data} source={source} onSent={setReceipt} />
            )}
          </>
        )}
      </main>
      {chatEnabled && (
        <PublicChatPanel open={chatOpen} onOpenChange={setChatOpen} onReserve={reserveFromChat} />
      )}
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-2xl border bg-card p-4 shadow-card sm:p-5">
      <div>
        <h2 className="text-base font-semibold">{title}</h2>
        {hint && <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function PublicForm({
  options,
  source,
  onSent,
}: {
  options: AppointmentOptions;
  source: "FORM" | "CHATBOT";
  onSent: (receipt: AppointmentReceipt) => void;
}) {
  const { today, now, slots } = options;
  const days = useMemo(
    () => upcomingDays(today, DATE_CHIPS).filter((day) => day <= options.lastDate),
    [today, options.lastDate],
  );
  const open = (day: string) => slots.some((slot) => !slotPassed(slot, day, today, now));
  const [draft, setDraft] = useState<AppointmentDraft>(() =>
    emptyDraft(days.find(open) ?? days[0] ?? ""),
  );
  const [errors, setErrors] = useState<DraftErrors>({});
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const update = (patch: Partial<AppointmentDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(patch)) delete next[key as keyof DraftErrors];
      return next;
    });
  };

  const phoneError =
    errors.phone ??
    (phoneTouched && draft.phone.trim() && !isValidPhone(draft.phone)
      ? "Nomor WhatsApp belum valid"
      : undefined);
  const estimate = estimateLabel(draft.keys, options);
  const stylist = options.staff.find((item) => item.id === draft.staffId)?.name ?? "Bebas";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure(null);
    const result = appointmentInput(draft, "public");
    if (!result.ok) {
      setErrors(result.errors);
      const first = FIELD_ORDER.find((field) => result.errors[field]);
      document
        .getElementById(`rsv-${first}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSending(true);
    try {
      onSent(await sendPublicAppointment({ ...result.input, consent: true, source }));
    } catch (caught) {
      setFailure(errorMessage(caught, "Reservasi gagal dikirim. Silakan coba lagi."));
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Section title="Data diri">
        <div className="space-y-2" id="rsv-customerName">
          <Label htmlFor="rsv-name">Nama lengkap*</Label>
          <Input
            id="rsv-name"
            autoComplete="name"
            className="h-12 md:h-12"
            value={draft.customerName}
            onChange={(event) => update({ customerName: event.target.value })}
            aria-invalid={!!errors.customerName || undefined}
            aria-describedby={errors.customerName ? "rsv-name-error" : undefined}
          />
          <FieldError id="rsv-name-error" message={errors.customerName} />
        </div>
        <div className="space-y-2" id="rsv-phone">
          <Label htmlFor="rsv-phone-input">No. WhatsApp*</Label>
          <div className="relative">
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 left-0 flex items-center border-r px-3 text-muted-foreground"
            >
              +62
            </span>
            <PhoneInput
              id="rsv-phone-input"
              national
              autoComplete="tel-national"
              placeholder="812-3456-7890"
              className="h-12 pl-16 md:h-12"
              value={draft.phone}
              onValueChange={(phone) => update({ phone })}
              onBlur={() => setPhoneTouched(true)}
              aria-invalid={!!phoneError || undefined}
              aria-describedby={phoneError ? "rsv-phone-error" : "rsv-phone-hint"}
            />
          </div>
          {phoneError ? (
            <FieldError id="rsv-phone-error" message={phoneError} />
          ) : (
            <p id="rsv-phone-hint" className="text-xs text-muted-foreground">
              Admin mengonfirmasi jadwal lewat nomor ini.
            </p>
          )}
        </div>
      </Section>

      <div id="rsv-keys">
        <Section
          title="Pilih layanan*"
          hint={
            draft.keys.length
              ? `${draft.keys.length} layanan dipilih${estimate ? ` · estimasi ${estimate}` : ""}`
              : "Boleh lebih dari satu. Harga akhir disesuaikan di kasir."
          }
        >
          <ServicePicker
            options={options}
            value={draft.keys}
            onChange={(keys) => update({ keys })}
            invalid={!!errors.keys}
            errorId="rsv-keys-error"
          />
          <FieldError id="rsv-keys-error" message={errors.keys} />
        </Section>
      </div>

      <Section title="Jadwal kunjungan*" hint="Jam yang dipilih akan dikonfirmasi admin.">
        <fieldset className="min-w-0 space-y-2" id="rsv-date">
          <legend className="mb-2 text-sm font-medium">Tanggal</legend>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none sm:-mx-5 sm:px-5">
            {days.map((day) => {
              const parts = dayParts(day);
              const selected = draft.date === day;
              return (
                <button
                  key={day}
                  type="button"
                  disabled={!open(day)}
                  aria-pressed={selected}
                  aria-label={dayLabel(day)}
                  onClick={() =>
                    update({
                      date: day,
                      time: draft.time && slotPassed(draft.time, day, today, now) ? "" : draft.time,
                    })
                  }
                  className={cn(
                    chip,
                    "h-[4.5rem] w-16 shrink-0 flex-col gap-0",
                    selected && chipOn,
                  )}
                >
                  <span
                    className={cn("text-xs", selected ? "opacity-90" : "text-muted-foreground")}
                  >
                    {day === today ? "Hari ini" : parts.weekday}
                  </span>
                  <span className="text-xl leading-tight font-bold tabular">{parts.day}</span>
                  <span
                    className={cn("text-xs", selected ? "opacity-90" : "text-muted-foreground")}
                  >
                    {parts.month}
                  </span>
                </button>
              );
            })}
          </div>
          <FieldError id="rsv-date-error" message={errors.date} />
        </fieldset>

        <fieldset className="min-w-0 space-y-2" id="rsv-time">
          <legend className="mb-2 text-sm font-medium">Jam</legend>
          <div className="grid grid-cols-4 gap-2">
            {slots.map((slot) => {
              const passed = slotPassed(slot, draft.date, today, now);
              const selected = draft.time === slot;
              return (
                <button
                  key={slot}
                  type="button"
                  disabled={passed}
                  aria-pressed={selected}
                  onClick={() => update({ time: slot })}
                  className={cn(chip, "h-12 flex-col gap-0 tabular", selected && chipOn)}
                >
                  {timeLabel(slot)}
                  {passed && <span className="text-[11px] font-normal">Lewat</span>}
                </button>
              );
            })}
          </div>
          <FieldError id="rsv-time-error" message={errors.time} />
        </fieldset>

        <fieldset className="min-w-0 space-y-2">
          <legend className="mb-2 text-sm font-medium">
            Stylist <span className="font-normal text-muted-foreground">(opsional)</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {[{ id: "", name: "Bebas" }, ...options.staff].map((item) => (
              <button
                key={item.id || "bebas"}
                type="button"
                aria-pressed={draft.staffId === item.id}
                onClick={() => update({ staffId: item.id })}
                className={cn(chip, "h-11 px-4", draft.staffId === item.id && chipOn)}
              >
                {item.name}
              </button>
            ))}
          </div>
        </fieldset>
      </Section>

      <Section title="Catatan">
        <div className="space-y-2">
          <Label htmlFor="rsv-notes" className="sr-only">
            Catatan untuk admin (opsional)
          </Label>
          <Textarea
            id="rsv-notes"
            rows={3}
            maxLength={500}
            placeholder="Contoh: rias wisuda, acara jam 13.00"
            value={draft.notes}
            onChange={(event) => update({ notes: event.target.value })}
          />
        </div>
        <div id="rsv-consent" className="space-y-2">
          <CheckboxCard
            checked={draft.consent}
            onChange={(consent) => update({ consent })}
            label="Saya setuju data saya digunakan untuk keperluan reservasi."
            hint="Nama dan nomor WhatsApp hanya dipakai admin salon untuk mengonfirmasi jadwal."
          />
          <FieldError id="rsv-consent-error" message={errors.consent} />
        </div>
      </Section>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85">
        <div className="mx-auto max-w-[640px] space-y-2.5 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <FormFailure message={failure} />
          <p className="truncate text-sm text-muted-foreground tabular" aria-live="polite">
            <span className="font-medium text-foreground">
              {draft.date ? shortDayLabel(draft.date) : "Pilih tanggal"}
              {" · "}
              {draft.time ? timeLabel(draft.time) : "pilih jam"}
            </span>
            {" · "}
            {draft.keys.length} layanan · {stylist}
          </p>
          <Button type="submit" size="pos" className="h-12 w-full text-base" disabled={sending}>
            {sending ? (
              <>
                <LoaderCircle className="animate-spin" aria-hidden />
                Mengirim…
              </>
            ) : (
              "Kirim Reservasi"
            )}
          </Button>
        </div>
      </div>
    </form>
  );
}

function Success({ receipt, onAgain }: { receipt: AppointmentReceipt; onAgain: () => void }) {
  const first = receipt.customerName.trim().split(/\s+/)[0];
  return (
    <div className="space-y-5 pt-4" role="status">
      <div className="flex flex-col items-center text-center">
        <div className="relative">
          <div className="flex size-20 items-center justify-center rounded-full bg-primary-soft">
            <CalendarCheck className="size-10 text-primary" aria-hidden />
          </div>
          <BrandMark className="absolute -top-1 -right-3 size-6 rotate-12 text-brand-pink" />
          <BrandMark className="absolute -bottom-1 -left-3 size-5 -rotate-45 text-brand-pink/70" />
        </div>
        <h1 className="mt-5 text-2xl font-bold tracking-tight">Reservasi terkirim!</h1>
        <p className="mt-2 max-w-sm text-muted-foreground">
          Terima kasih, {first}. Admin akan mengonfirmasi jadwal Anda melalui WhatsApp.
        </p>
      </div>

      <dl className="divide-y rounded-2xl border bg-card px-4 shadow-card sm:px-5">
        <div className="flex items-center justify-between gap-3 py-3.5">
          <dt className="text-sm text-muted-foreground">Kode reservasi</dt>
          <dd className="text-lg font-bold tracking-wide tabular">{receipt.code}</dd>
        </div>
        <div className="flex items-start justify-between gap-3 py-3.5">
          <dt className="text-sm text-muted-foreground">Tanggal & jam</dt>
          <dd className="text-right font-medium">
            {dayLabel(receipt.date)}
            <br />
            pukul {timeLabel(receipt.time)}
          </dd>
        </div>
        <div className="flex items-start justify-between gap-3 py-3.5">
          <dt className="text-sm text-muted-foreground">Layanan</dt>
          <dd className="text-right font-medium">
            {receipt.items.map((item) => (
              <span key={item} className="block">
                {item}
              </span>
            ))}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3 py-3.5">
          <dt className="text-sm text-muted-foreground">Stylist</dt>
          <dd className="font-medium">{receipt.staff ?? "Bebas"}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 py-3.5">
          <dt className="text-sm text-muted-foreground">Status</dt>
          <dd>
            <Badge variant="warning">Menunggu konfirmasi</Badge>
          </dd>
        </div>
      </dl>

      <p className="flex items-start gap-2 rounded-xl bg-tone-blue-soft px-3.5 py-3 text-sm text-info">
        <MessageCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
        Simpan kode {receipt.code}. Bila perlu mengubah jadwal, sebutkan kode ini saat admin
        menghubungi Anda.
      </p>

      <Button variant="outline" size="pos" className="w-full" onClick={onAgain}>
        Buat reservasi lain
      </Button>
    </div>
  );
}

function FormSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-label="Memuat formulir">
      <Skeleton className="h-44 rounded-2xl" />
      <Skeleton className="h-80 rounded-2xl" />
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}
