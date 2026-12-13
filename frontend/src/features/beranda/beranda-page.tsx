import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { ArrowRight, CalendarDays, MessageCircle } from "lucide-react";
import { LeafShape } from "@/components/brand";
import { FullPageLoader } from "@/components/full-page-loader";
import { PublicFooter, PublicHeader, publicWidth } from "@/components/layout/public-layout";
import { Button } from "@/components/ui/button";
import { pillGroup, pillItem } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/features/auth/session";
import { chatStatus } from "@/features/chat/api";
import { PublicChatPanel } from "@/features/chat/public-chat";
import { dayLabel, timeLabel } from "@/features/reservasi/appointment";
import { loadPublicForm } from "@/features/reservasi/api";
import { SLOT_STATE_LABEL, slotBookable, type Schedule } from "@/features/reservasi/schedule";
import { useRequest, type RequestState } from "@/hooks/use-request";
import { cn } from "@/lib/utils";
import type { AppointmentOptions } from "@/types/api";
import { bookingHours, closedDays, nextFreeDay, priceGroups } from "./beranda";

type FormState = RequestState<{ options: AppointmentOptions; schedule: Schedule }>;

/** Alamat utama: pelanggan melihat beranda, kasir yang sudah masuk langsung ke Kasir. */
export function HomeRoute() {
  const { state } = useSession();
  if (state.status === "loading") return <FullPageLoader />;
  if (state.status === "authenticated") return <Navigate to="/kasir" replace />;
  return <BerandaPage />;
}

function BerandaPage() {
  const navigate = useNavigate();
  const { hash, key } = useLocation();
  const { state, retry } = useRequest("beranda", loadPublicForm);
  const chat = useRequest("chat-status", chatStatus);
  const chatEnabled = chat.state.status === "success" && chat.state.data.enabled;
  const [chatOpen, setChatOpen] = useState(false);
  const loaded = state.status !== "loading";

  // Tautan #harga, #cara, #jam (juga dari halaman lain). Diulang setelah data masuk, karena daftar
  // harga mengubah tinggi halaman.
  useEffect(() => {
    if (!hash) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document
      .getElementById(hash.slice(1))
      ?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
  }, [hash, key, loaded]);

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <PublicHeader onAsk={chatEnabled ? () => setChatOpen(true) : undefined} />
      <main className="flex-1">
        <Hero state={state} onRetry={retry} />
        <Prices state={state} onRetry={retry} />
        <Steps />
        <Hours state={state} onAsk={chatEnabled ? () => setChatOpen(true) : undefined} />
      </main>
      <PublicFooter />
      {chatEnabled && (
        <PublicChatPanel
          open={chatOpen}
          onOpenChange={setChatOpen}
          onReserve={() => void navigate("/janji-temu?sumber=chatbot")}
        />
      )}
    </div>
  );
}

function Hero({ state, onRetry }: { state: FormState; onRetry: () => void }) {
  return (
    <section className="relative overflow-x-clip">
      <LeafShape className="top-10 right-[-16rem] size-[34rem] text-primary/[0.07] md:right-[-12rem] lg:-top-10 lg:right-[max(-8rem,calc(50%-46rem))] lg:size-[47rem]" />
      <div
        className={`${publicWidth} relative grid items-center gap-10 pt-8 pb-16 md:pt-14 md:pb-24 lg:grid-cols-[minmax(0,1fr)_27rem] lg:gap-16`}
      >
        <div>
          <h1 className="max-w-[13ch] text-[clamp(2.75rem,7.2vw,5rem)] leading-[0.98] font-bold tracking-[-0.02em] text-balance">
            Salon khusus muslimah di Bojonggede
          </h1>
          <p className="mt-6 max-w-[46ch] text-lg text-muted-foreground md:text-xl">
            Gunting, creambath, facial, lulur, sampai rias wisuda. Pilih jam yang masih kosong dari
            sini, nanti admin mengabari lewat WhatsApp.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button className="h-14 px-7 text-lg md:h-14" asChild>
              <Link to="/janji-temu">Buat janji temu</Link>
            </Button>
            <Button variant="outline" className="h-14 px-7 text-lg md:h-14" asChild>
              <Link to="/#harga">Lihat harga</Link>
            </Button>
          </div>
        </div>
        <FreeHours state={state} onRetry={onRetry} />
      </div>
    </section>
  );
}

/** Kartu mawar berisi jam kosong terdekat dari jadwal asli; tiap jam membuka formulir terisi. */
function FreeHours({ state, onRetry }: { state: FormState; onRetry: () => void }) {
  const free = state.status === "success" ? nextFreeDay(state.data.schedule) : null;
  return (
    <section
      aria-label="Jam yang masih kosong"
      className="rounded-3xl bg-rose p-5 text-rose-ink sm:p-7"
    >
      {state.status === "loading" && (
        <div role="status" aria-label="Memuat jadwal" className="space-y-3">
          <Skeleton className="h-8 w-56 bg-card/60" />
          <Skeleton className="h-5 w-40 bg-card/60" />
          <div className="grid grid-cols-3 gap-2 pt-4">
            {Array.from({ length: 9 }, (_, index) => (
              <Skeleton key={index} className="h-16 rounded-xl bg-card/60" />
            ))}
          </div>
        </div>
      )}
      {state.status === "error" && (
        <div className="space-y-4">
          <h2 className="text-2xl leading-tight font-bold">Jadwal belum bisa dimuat</h2>
          <p>{state.message}</p>
          <Button variant="outline" className="border-transparent" onClick={onRetry}>
            Coba lagi
          </Button>
        </div>
      )}
      {state.status === "success" && !free && (
        <>
          <h2 className="text-2xl leading-tight font-bold">Jadwal sedang penuh</h2>
          <p className="mt-2">
            Belum ada jam kosong sampai {dayLabel(state.data.schedule.lastDate)}. Silakan cek lagi
            nanti.
          </p>
        </>
      )}
      {free && (
        <>
          <h2 className="text-[1.75rem] leading-tight font-bold">{free.title}</h2>
          <p className="mt-1">{dayLabel(free.day.date)}</p>
          <ul className="mt-5 grid grid-cols-3 gap-2">
            {free.day.slots.map((slot) => {
              const open = slotBookable(slot);
              const content = (
                <>
                  <span className="font-heading text-xl leading-none font-bold tabular">
                    {timeLabel(slot.time)}
                  </span>
                  {slot.state !== "OPEN" && (
                    <span className="text-xs leading-none">{SLOT_STATE_LABEL[slot.state]}</span>
                  )}
                </>
              );
              const base = "flex h-16 flex-col items-center justify-center gap-1.5 rounded-xl";
              return (
                <li key={slot.time}>
                  {open ? (
                    <Link
                      to={`/janji-temu?tanggal=${free.day.date}&jam=${slot.time}`}
                      className={cn(
                        base,
                        "bg-card text-foreground transition-colors duration-150 hover:bg-rose-ink hover:text-primary-foreground",
                      )}
                    >
                      {content}
                    </Link>
                  ) : (
                    <span className={cn(base, "border border-dashed border-rose-ink/30")}>
                      {content}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          <Link
            to="/janji-temu"
            className="mt-3 -mb-2 inline-flex min-h-11 items-center gap-2 font-semibold underline-offset-4 hover:underline"
          >
            <CalendarDays className="size-5" aria-hidden />
            Lihat hari lain
          </Link>
        </>
      )}
    </section>
  );
}

function Prices({ state, onRetry }: { state: FormState; onRetry: () => void }) {
  const options = state.status === "success" ? state.data.options : null;
  const groups = useMemo(() => (options ? priceGroups(options) : []), [options]);
  const [selected, setSelected] = useState<string | null>(null);
  const group = groups.find((item) => item.id === selected) ?? groups[0];
  return (
    <section
      id="harga"
      className="relative scroll-mt-20 pb-16 md:pb-24"
      aria-labelledby="harga-judul"
    >
      <div className={publicWidth}>
        <div className="max-w-2xl">
          <h2
            id="harga-judul"
            className="text-4xl leading-[1.05] font-bold tracking-[-0.01em] md:text-5xl"
          >
            Layanan dan harga
          </h2>
          <p className="mt-3 text-lg text-muted-foreground">
            Yang tertulis sebagai rentang dipastikan di salon sebelum dikerjakan. Ketuk satu layanan
            untuk langsung memilih jamnya.
          </p>
        </div>

        {state.status === "loading" && (
          <Skeleton
            className="mt-8 h-96 rounded-3xl"
            role="status"
            aria-label="Memuat daftar harga"
          />
        )}
        {state.status === "error" && (
          <div className="mt-8 flex flex-col items-start gap-4 rounded-3xl border bg-card p-6">
            <p>Daftar harga belum bisa dimuat. {state.message}</p>
            <Button variant="outline" onClick={onRetry}>
              Coba lagi
            </Button>
          </div>
        )}
        {group && (
          <div className="mt-8 grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
            <div
              role="group"
              aria-label="Kategori layanan"
              className={cn(
                pillGroup,
                "lg:sticky lg:top-24 lg:mx-0 lg:max-w-none lg:flex-col lg:self-start lg:overflow-visible lg:p-0",
              )}
            >
              {groups.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={item.id === group.id}
                  onClick={() => setSelected(item.id)}
                  className={cn(
                    pillItem(item.id === group.id),
                    "text-[15px] lg:h-auto lg:min-h-12 lg:justify-start lg:rounded-xl lg:py-2.5 lg:text-left lg:whitespace-normal",
                    item.id !== group.id &&
                      "lg:border-transparent lg:bg-transparent lg:hover:bg-muted",
                  )}
                >
                  {item.title}
                </button>
              ))}
            </div>
            <div className="rounded-3xl border bg-card px-5 pt-5 pb-2 md:px-8 md:pt-7 md:pb-4">
              <h3 className="text-2xl font-bold">{group.title}</h3>
              <ul className="mt-2 grid md:grid-cols-2 md:gap-x-12">
                {group.rows.map((row) => (
                  <li key={row.key} className="border-t first:border-t-0 md:nth-2:border-t-0">
                    <Link
                      to={`/janji-temu?layanan=${row.key}`}
                      className="group flex min-h-14 items-center gap-3 py-2.5"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block leading-snug font-medium decoration-primary/40 underline-offset-4 group-hover:underline">
                          {row.title}
                        </span>
                        {row.contents && (
                          <span className="mt-0.5 block text-sm text-muted-foreground">
                            {row.contents}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 font-heading font-bold text-primary tabular">
                        {row.price}
                      </span>
                      <ArrowRight
                        className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-primary"
                        aria-hidden
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

const STEPS = [
  {
    title: "Pilih hari dan jam",
    text: "Jam yang penuh sudah ditandai, jadi tidak perlu bertanya dulu.",
  },
  {
    title: "Pilih perawatan",
    text: "Boleh lebih dari satu. Stylist bisa dipilih, bisa juga dibebaskan.",
  },
  {
    title: "Tunggu kabar WhatsApp",
    text: "Admin mengonfirmasi jadwal lewat nomor yang Anda isi.",
  },
];

function Steps() {
  return (
    <section id="cara" className="scroll-mt-20" aria-labelledby="cara-judul">
      <div className={publicWidth}>
        <div className="relative overflow-hidden rounded-3xl bg-primary px-6 py-10 text-primary-foreground md:px-12 md:py-14">
          <LeafShape className="-top-24 -right-20 size-96 -rotate-12 text-primary-deep/50" />
          <div className="relative flex flex-wrap items-end justify-between gap-6">
            <h2
              id="cara-judul"
              className="text-4xl leading-[1.05] font-bold tracking-[-0.01em] md:text-5xl"
            >
              Cara membuat janji temu
            </h2>
            <Button
              className="h-12 bg-card px-6 text-base text-primary hover:bg-primary-soft md:h-12"
              asChild
            >
              <Link to="/janji-temu">Mulai pilih jam</Link>
            </Button>
          </div>
          <ol className="relative mt-10 grid gap-8 md:mt-14 md:grid-cols-3 md:gap-10">
            {STEPS.map((step, index) => (
              <li key={step.title} className="border-t border-on-primary/40 pt-5">
                <span
                  className="font-heading text-5xl leading-none font-bold text-rose"
                  aria-hidden
                >
                  {index + 1}
                </span>
                <h3 className="mt-4 text-xl font-bold">{step.title}</h3>
                <p className="mt-1.5 max-w-[34ch] text-on-primary">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

function Hours({ state, onAsk }: { state: FormState; onAsk?: () => void }) {
  const schedule = state.status === "success" ? state.data.schedule : null;
  const closed = schedule ? closedDays(schedule) : [];
  return (
    <section id="jam" className="scroll-mt-20 py-16 md:py-24" aria-labelledby="jam-judul">
      <div className={`${publicWidth} grid gap-10 lg:grid-cols-[minmax(0,1fr)_27rem] lg:gap-16`}>
        <div>
          <h2
            id="jam-judul"
            className="text-4xl leading-[1.05] font-bold tracking-[-0.01em] md:text-5xl"
          >
            Jam reservasi
          </h2>
          <p className="mt-3 text-lg text-muted-foreground">
            Janji pertama dan terakhir yang bisa dipesan setiap hari.
          </p>
          {schedule ? (
            <>
              <dl className="mt-6 border-t">
                {bookingHours(schedule).map((row) => (
                  <div
                    key={row.label}
                    className="flex items-baseline justify-between gap-4 border-b py-4"
                  >
                    <dt className="text-lg font-medium">
                      {row.label}
                      {row.today && (
                        <span className="ml-3 rounded-full bg-primary-soft px-2.5 py-1 align-middle text-xs font-semibold text-primary">
                          Hari ini
                        </span>
                      )}
                    </dt>
                    <dd className="font-heading text-xl font-bold tabular">
                      {timeLabel(row.first)}–{timeLabel(row.last)}
                    </dd>
                  </div>
                ))}
              </dl>
              {closed.length > 0 && (
                <p className="mt-4 text-muted-foreground">Tutup: {closed.join("; ")}.</p>
              )}
            </>
          ) : (
            state.status === "loading" && <Skeleton className="mt-6 h-48 rounded-2xl" />
          )}
        </div>
        <div className="self-start rounded-3xl bg-rose p-6 text-rose-ink sm:p-8">
          <h2 className="text-3xl leading-tight font-bold">
            {onAsk ? "Masih ada yang mau ditanyakan?" : "Khusus wanita"}
          </h2>
          <p className="mt-3">
            {onAsk
              ? "Tanya Shafwah menjawab soal perawatan, harga, dan jam buka kapan saja."
              : "Salon ini hanya menerima pelanggan wanita. Lokasinya di Bojonggede, Bogor."}
          </p>
          {onAsk && (
            <Button
              className="mt-6 h-12 bg-rose-ink px-6 text-base hover:bg-foreground md:h-12"
              onClick={onAsk}
            >
              <MessageCircle />
              Tanya Shafwah
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
