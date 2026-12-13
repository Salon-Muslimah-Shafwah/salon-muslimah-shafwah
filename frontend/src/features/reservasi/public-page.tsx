import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { CalendarDays, Check, CircleAlert, LoaderCircle } from "lucide-react";
import { LeafShape } from "@/components/brand";
import { PublicFooter, PublicHeader, publicWidth } from "@/components/layout/public-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PhoneInput } from "@/components/phone-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { pillItem } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { chatStatus } from "@/features/chat/api";
import { ChatInvite, PublicChatPanel } from "@/features/chat/public-chat";
import { CheckboxCard, FieldError, FormFailure } from "@/features/menu/form-parts";
import { useRequest } from "@/hooks/use-request";
import { errorMessage, isConflict } from "@/lib/errors";
import { formatPriceRange } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AppointmentOptions, AppointmentReceipt } from "@/types/api";
import {
  appointmentInput,
  choiceBounds,
  choiceTitle,
  dayLabel,
  emptyDraft,
  estimateLabel,
  isValidPhone,
  PUBLIC_FIELD_ORDER,
  shortDayLabel,
  timeLabel,
  type AppointmentDraft,
  type DraftErrors,
} from "./appointment";
import { loadPublicForm, loadPublicSchedule, sendPublicAppointment } from "./api";
import {
  findSlot,
  firstBookableDay,
  leadNotice,
  linkedSlot,
  nearestDays,
  slotBookable,
  type Schedule,
} from "./schedule";
import { DayStrip, ScheduleCalendar, SlotGrid } from "./schedule-picker";
import { ServicePicker } from "./service-picker";

/** Pilihan yang dibawa tautan dari beranda. */
interface Prefill {
  date: string | null;
  time: string | null;
  service: string | null;
}

const NO_PREFILL: Prefill = { date: null, time: null, service: null };
/** Dua minggu terlihat langsung; tanggal sesudahnya lewat kalender. */
const STRIP_DAYS = 14;

/**
 * Formulir reservasi publik tanpa login. Chatbot menautkan ke `/janji-temu?sumber=chatbot`, atau
 * pelanggan menekan "Isi formulir reservasi" di panel Tanya Shafwah, supaya sumbernya tercatat
 * "Chatbot" di daftar reservasi kasir. Beranda menautkan ke `?tanggal=…&jam=…` atau `?layanan=…`.
 */
export function PublicReservationPage() {
  const [params] = useSearchParams();
  const [source, setSource] = useState<"FORM" | "CHATBOT">(
    params.get("sumber") === "chatbot" ? "CHATBOT" : "FORM",
  );
  /** Formulir dimuat ulang tiap "Buat reservasi lain" supaya jadwalnya terbaru. */
  const [visit, setVisit] = useState(0);
  const form = useRequest(`janji-temu-${visit}`, loadPublicForm);
  const chat = useRequest("chat-status", chatStatus);
  const chatEnabled = chat.state.status === "success" && chat.state.data.enabled;
  const [chatOpen, setChatOpen] = useState(false);
  const [receipt, setReceipt] = useState<AppointmentReceipt | null>(null);

  /** Dari panel chat ke formulir: sumber jadi Chatbot, lalu ke langkah pertama. */
  function reserveFromChat() {
    setSource("CHATBOT");
    setChatOpen(false);
    setReceipt(null);
    window.setTimeout(() => {
      document.getElementById("rsv-date")?.scrollIntoView({ block: "center" });
    }, 300);
  }

  useEffect(() => {
    const previous = document.title;
    document.title = "Buat janji temu · Salon Muslimah Shafwah";
    return () => {
      document.title = previous;
    };
  }, []);

  useEffect(() => {
    if (receipt) window.scrollTo({ top: 0 });
  }, [receipt]);

  const prefill: Prefill =
    visit > 0
      ? NO_PREFILL
      : {
          date: params.get("tanggal"),
          time: params.get("jam"),
          service: params.get("layanan"),
        };
  const invite = chatEnabled ? <ChatInvite onOpen={() => setChatOpen(true)} /> : null;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <PublicHeader
        onAsk={chatEnabled ? () => setChatOpen(true) : undefined}
        action={
          <span className="rounded-full bg-rose px-3.5 py-2 text-sm font-semibold text-rose-ink">
            Khusus wanita
          </span>
        }
      />

      <main className={cn(publicWidth, "flex-1 pt-6 pb-56 md:pt-10 lg:pb-24")}>
        {receipt ? (
          <Success
            receipt={receipt}
            onAgain={() => {
              setVisit((value) => value + 1);
              setReceipt(null);
            }}
          />
        ) : (
          <>
            <h1 className="text-4xl leading-[1.05] font-bold tracking-[-0.01em] md:text-5xl">
              Buat janji temu
            </h1>
            <p className="mt-3 max-w-[52ch] text-lg text-muted-foreground">
              Pilih jam yang kosong, lalu isi data Anda. Admin mengonfirmasi lewat WhatsApp.
            </p>
            <div className="mt-6 md:mt-9">
              {form.state.status === "loading" && <FormSkeleton />}
              {form.state.status === "error" && (
                <div className="flex flex-col items-center gap-3 rounded-3xl border bg-card p-8 text-center">
                  <CircleAlert className="size-8 text-destructive" aria-hidden />
                  <p className="text-muted-foreground">{form.state.message}</p>
                  <Button onClick={form.retry}>Coba lagi</Button>
                </div>
              )}
              {form.state.status === "success" && (
                <PublicForm
                  {...form.state.data}
                  prefill={prefill}
                  source={source}
                  invite={invite}
                  onSent={setReceipt}
                />
              )}
            </div>
          </>
        )}
      </main>
      <div className={cn(!receipt && "max-lg:hidden")}>
        <PublicFooter />
      </div>
      {chatEnabled && (
        <PublicChatPanel open={chatOpen} onOpenChange={setChatOpen} onReserve={reserveFromChat} />
      )}
    </div>
  );
}

/** Satu langkah formulir: nomor yang berubah jadi centang setelah terisi. */
function Step({
  number,
  title,
  hint,
  optional = false,
  done,
  children,
}: {
  number: number;
  title: string;
  hint?: ReactNode;
  optional?: boolean;
  done: boolean;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={`langkah-${number}`}
      className="border-t py-8 first:border-t-0 first:pt-0 last:pb-0"
    >
      <div className="flex items-start gap-3.5">
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-primary font-heading text-lg leading-none font-bold transition-colors duration-200",
            done ? "bg-primary text-primary-foreground" : "text-primary",
          )}
          aria-hidden
        >
          {done ? <Check className="size-5" strokeWidth={3} /> : number}
        </span>
        <div className="min-w-0 pt-0.5">
          <h2 id={`langkah-${number}`} className="text-2xl leading-tight font-bold">
            {title}
            {optional && (
              <span className="ml-2 font-sans text-base font-normal text-muted-foreground">
                opsional
              </span>
            )}
            {done && <span className="sr-only"> (sudah diisi)</span>}
          </h2>
          {hint && <p className="mt-1 text-muted-foreground">{hint}</p>}
        </div>
      </div>
      <div className="mt-5 space-y-5 md:pl-[3.125rem]">{children}</div>
    </section>
  );
}

function PublicForm({
  options,
  schedule: initialSchedule,
  prefill,
  source,
  invite,
  onSent,
}: {
  options: AppointmentOptions;
  schedule: Schedule;
  prefill: Prefill;
  source: "FORM" | "CHATBOT";
  /** Ajakan bertanya ke chatbot; di atas formulir di HP, di bawah ringkasan di laptop. */
  invite: ReactNode;
  onSent: (receipt: AppointmentReceipt) => void;
}) {
  const [schedule, setSchedule] = useState(initialSchedule);
  const [draft, setDraft] = useState<AppointmentDraft>(() => {
    const linked = linkedSlot(initialSchedule, prefill.date, prefill.time);
    const known = prefill.service && choiceTitle(prefill.service, options);
    return {
      ...emptyDraft(linked?.date ?? firstBookableDay(initialSchedule)),
      time: linked?.time ?? "",
      keys: known && prefill.service ? [prefill.service] : [],
    };
  });
  const strip = nearestDays(schedule, STRIP_DAYS);
  const [calendarOpen, setCalendarOpen] = useState(
    () => !!draft.date && !strip.some((day) => day.date === draft.date),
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

  const soonNotice = leadNotice(schedule, draft.date);
  const slot = draft.time ? findSlot(schedule, draft.date, draft.time) : undefined;
  const scheduled = !!draft.date && !!draft.time;
  const nameDone = !!draft.customerName.trim();
  const phoneDone = isValidPhone(draft.phone);
  const missing = [
    !scheduled && "jam",
    !draft.keys.length && "perawatan",
    !nameDone && "nama",
    !phoneDone && "nomor WhatsApp",
    !draft.consent && "persetujuan",
  ].filter((item): item is string => !!item);

  const chooseDate = (date: string) =>
    update({
      date,
      time: slotBookable(findSlot(schedule, date, draft.time), draft.staffId) ? draft.time : "",
    });

  function showErrors(next: DraftErrors) {
    setErrors(next);
    const first = PUBLIC_FIELD_ORDER.find((field) => next[field]);
    document
      .getElementById(`rsv-${first}`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  /** Jam keburu diambil orang lain: muat jadwal terbaru, isian lain tetap. */
  async function reloadSchedule() {
    const fresh = await loadPublicSchedule(options).catch(() => null);
    if (!fresh) return;
    setSchedule(fresh);
    if (slotBookable(findSlot(fresh, draft.date, draft.time), draft.staffId)) return;
    update({ time: "" });
    showErrors({ time: "Jam tadi sudah tidak tersedia. Pilih jam lain." });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure(null);
    const result = appointmentInput(draft, "public");
    if (!result.ok) return showErrors(result.errors);
    setSending(true);
    try {
      onSent(await sendPublicAppointment({ ...result.input, consent: true, source }));
    } catch (caught) {
      setFailure(errorMessage(caught, "Reservasi gagal dikirim. Silakan coba lagi."));
      if (isConflict(caught)) await reloadSchedule();
    } finally {
      setSending(false);
    }
  }

  const submitLabel = sending ? (
    <>
      <LoaderCircle className="animate-spin" aria-hidden />
      Mengirim…
    </>
  ) : (
    "Kirim reservasi"
  );

  return (
    <form
      onSubmit={submit}
      noValidate
      className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-10"
    >
      <div className="min-w-0">
        {invite && <div className="mb-8 lg:hidden">{invite}</div>}
        <div className="md:rounded-3xl md:border md:bg-card md:p-8">
          <Step number={1} title="Hari dan jam" done={scheduled}>
            <fieldset className="min-w-0 space-y-3" id="rsv-date">
              <legend className="sr-only">Tanggal</legend>
              <DayStrip days={strip} today={schedule.today} date={draft.date} onDate={chooseDate} />
              {calendarOpen ? (
                <div className="rounded-2xl border p-4 max-md:bg-card">
                  <ScheduleCalendar schedule={schedule} date={draft.date} onDate={chooseDate} />
                </div>
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  className="-ml-3 px-3 text-primary"
                  onClick={() => setCalendarOpen(true)}
                >
                  <CalendarDays />
                  Tanggal lain sampai {shortDayLabel(schedule.lastDate)}
                </Button>
              )}
              <FieldError id="rsv-date-error" message={errors.date} />
            </fieldset>

            {draft.date && (
              <fieldset className="min-w-0 space-y-3" id="rsv-time">
                <legend className="mb-3 text-lg font-semibold">{dayLabel(draft.date)}</legend>
                <SlotGrid
                  schedule={schedule}
                  date={draft.date}
                  time={draft.time}
                  staffId={draft.staffId}
                  onTime={(time) => update({ time })}
                  className="sm:grid-cols-5"
                />
                {soonNotice && <p className="text-muted-foreground">{soonNotice}</p>}
                <FieldError id="rsv-time-error" message={errors.time} />
              </fieldset>
            )}
          </Step>

          <Step
            number={2}
            title="Perawatan"
            hint="Boleh lebih dari satu. Harga akhir disesuaikan di kasir."
            done={draft.keys.length > 0}
          >
            <div id="rsv-keys" className="space-y-3">
              <ServicePicker
                options={options}
                value={draft.keys}
                onChange={(keys) => update({ keys })}
                invalid={!!errors.keys}
                errorId="rsv-keys-error"
              />
              <FieldError id="rsv-keys-error" message={errors.keys} />
            </div>
          </Step>

          <Step
            number={3}
            title="Stylist"
            optional
            hint={
              draft.staffId
                ? `Jam bertanda "Ada janji" berarti ${stylist} sudah dipesan.`
                : "Bebas berarti dilayani stylist yang tersedia."
            }
            done={scheduled}
          >
            <div className="flex flex-wrap gap-2" role="group" aria-label="Stylist">
              {[{ id: "", name: "Bebas" }, ...options.staff].map((item) => {
                const busy = !!item.id && !!slot?.busyStaff.includes(item.id);
                const selected = draft.staffId === item.id;
                return (
                  <button
                    key={item.id || "bebas"}
                    type="button"
                    disabled={busy}
                    aria-pressed={selected}
                    onClick={() => update({ staffId: item.id })}
                    className={pillItem(
                      selected,
                      "px-5 text-base disabled:cursor-not-allowed disabled:border-dashed disabled:bg-transparent disabled:text-muted-foreground lg:h-11",
                    )}
                  >
                    {item.name}
                    {busy && <span className="text-xs font-normal">ada janji</span>}
                  </button>
                );
              })}
            </div>
          </Step>

          <Step number={4} title="Data Anda" done={nameDone && phoneDone && draft.consent}>
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-2" id="rsv-customerName">
                <Label htmlFor="rsv-name">Nama lengkap</Label>
                <Input
                  id="rsv-name"
                  autoComplete="name"
                  required
                  className="h-12 md:h-12"
                  value={draft.customerName}
                  onChange={(event) => update({ customerName: event.target.value })}
                  aria-invalid={!!errors.customerName || undefined}
                  aria-describedby={errors.customerName ? "rsv-name-error" : undefined}
                />
                <FieldError id="rsv-name-error" message={errors.customerName} />
              </div>
              <div className="space-y-2" id="rsv-phone">
                <Label htmlFor="rsv-phone-input">Nomor WhatsApp</Label>
                <div className="relative">
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-y-0 left-0 flex items-center border-r border-input px-3 text-muted-foreground"
                  >
                    +62
                  </span>
                  <PhoneInput
                    id="rsv-phone-input"
                    national
                    required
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
                  <p id="rsv-phone-hint" className="text-sm text-muted-foreground">
                    Konfirmasi jadwal dikirim ke nomor ini.
                  </p>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="rsv-notes">
                Catatan untuk admin{" "}
                <span className="font-normal text-muted-foreground">(opsional)</span>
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
                hint="Nama dan nomor WhatsApp hanya dipakai salon untuk mengabari dan mengingatkan jadwal Anda, termasuk lewat pesan WhatsApp otomatis."
              />
              <FieldError id="rsv-consent-error" message={errors.consent} />
            </div>
          </Step>
        </div>
      </div>

      <aside className="sticky top-24 hidden space-y-4 lg:block" aria-label="Ringkasan janji temu">
        <div className="overflow-hidden rounded-3xl border bg-card">
          <div className="bg-rose px-6 pt-5 pb-6 text-rose-ink" aria-live="polite">
            <p className="font-medium">Janji temu Anda</p>
            <p className="mt-3 font-heading text-[2.75rem] leading-none font-bold tabular">
              {draft.time ? timeLabel(draft.time) : "Pilih jam"}
            </p>
            <p className="mt-2 text-lg font-medium">
              {draft.date ? dayLabel(draft.date) : "Tanggal belum dipilih"}
            </p>
          </div>
          <div className="space-y-4 p-6">
            {draft.keys.length ? (
              <ul className="max-h-44 space-y-2 overflow-y-auto">
                {draft.keys.map((key) => {
                  const bounds = choiceBounds(key, options);
                  return (
                    <li key={key} className="flex items-baseline justify-between gap-4 text-[15px]">
                      <span className="min-w-0">{choiceTitle(key, options)}</span>
                      <span className="shrink-0 text-muted-foreground tabular">
                        {bounds ? formatPriceRange(...bounds) : "di kasir"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-muted-foreground">Belum ada perawatan yang dipilih.</p>
            )}
            <dl className="space-y-2 border-t border-dashed pt-4">
              {estimate && (
                <div className="flex items-baseline justify-between gap-4">
                  <dt>Estimasi</dt>
                  <dd className="font-heading text-xl font-bold tabular">{estimate}</dd>
                </div>
              )}
              <div className="flex items-baseline justify-between gap-4">
                <dt>Stylist</dt>
                <dd className="font-medium">{stylist}</dd>
              </div>
            </dl>
            <FormFailure message={failure} />
            <Button type="submit" size="pos" className="w-full text-lg" disabled={sending}>
              {submitLabel}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              {missing.length
                ? `Belum diisi: ${missing.join(", ")}.`
                : "Sudah lengkap, tinggal dikirim."}
            </p>
          </div>
        </div>
        {invite}
      </aside>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-card lg:hidden">
        <div className="mx-auto max-w-[720px] space-y-2.5 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <FormFailure message={failure} />
          <p className="flex items-baseline justify-between gap-3 tabular" aria-live="polite">
            <span className="truncate font-semibold">
              {draft.date ? shortDayLabel(draft.date) : "Pilih tanggal"}
              {", "}
              {draft.time ? timeLabel(draft.time) : "pilih jam"}
            </span>
            <span className="shrink-0 text-sm text-muted-foreground">
              {draft.keys.length ? (estimate ?? `${draft.keys.length} layanan`) : "pilih perawatan"}
            </span>
          </p>
          <Button type="submit" size="pos" className="h-12 w-full text-base" disabled={sending}>
            {submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}

function Success({ receipt, onAgain }: { receipt: AppointmentReceipt; onAgain: () => void }) {
  const first = receipt.customerName.trim().split(/\s+/)[0];
  return (
    <div className="mx-auto max-w-xl" role="status">
      <div className="overflow-hidden rounded-3xl border bg-card">
        <div className="relative overflow-hidden bg-primary px-6 py-8 text-primary-foreground sm:px-9 sm:py-10">
          <LeafShape className="-right-12 -bottom-20 size-72 text-primary-deep/55" />
          <div className="relative">
            <h1 className="text-3xl leading-tight font-bold sm:text-4xl">Reservasi terkirim</h1>
            <p className="mt-2 max-w-[38ch] text-on-primary">
              Terima kasih, {first}. Admin akan mengonfirmasi jadwal Anda lewat WhatsApp.
            </p>
            <p className="mt-8 text-sm text-on-primary">Kode reservasi</p>
            <p className="font-heading text-[2.75rem] leading-none font-bold tracking-wide tabular sm:text-6xl">
              {receipt.code}
            </p>
          </div>
        </div>
        <dl className="divide-y px-6 py-2 sm:px-9">
          <div className="flex items-start justify-between gap-4 py-4">
            <dt className="text-muted-foreground">Jadwal</dt>
            <dd className="text-right font-semibold">
              {dayLabel(receipt.date)}
              <br />
              pukul {timeLabel(receipt.time)}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4 py-4">
            <dt className="text-muted-foreground">Perawatan</dt>
            <dd className="text-right font-medium">
              {receipt.items.map((item) => (
                <span key={item} className="block">
                  {item}
                </span>
              ))}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-4">
            <dt className="text-muted-foreground">Stylist</dt>
            <dd className="font-medium">{receipt.staff ?? "Bebas"}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-4">
            <dt className="text-muted-foreground">Status</dt>
            <dd>
              <Badge variant="warning">Menunggu konfirmasi</Badge>
            </dd>
          </div>
        </dl>
        <p className="border-t border-dashed px-6 py-5 text-muted-foreground sm:px-9">
          Simpan kode ini. Kalau perlu mengubah jadwal, sebutkan saat admin menghubungi Anda.
        </p>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <Button variant="outline" size="pos" onClick={onAgain}>
          Buat reservasi lain
        </Button>
        <Button variant="ghost" size="pos" asChild>
          <Link to="/">Kembali ke beranda</Link>
        </Button>
      </div>
    </div>
  );
}

function FormSkeleton() {
  return (
    <div
      className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-10"
      role="status"
      aria-label="Memuat formulir"
    >
      <Skeleton className="h-[36rem] rounded-3xl" />
      <Skeleton className="hidden h-80 rounded-3xl lg:block" />
    </div>
  );
}
