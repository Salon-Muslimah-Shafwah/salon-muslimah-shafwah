import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { ArrowRight, CalendarDays, MessageCircle } from "lucide-react";
import { PublicFooter, PublicHeader, publicWidth } from "@/components/layout/public-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { pillGroup, pillItem } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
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

export function BerandaPage() {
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
    <section>
      <div
        className={`${publicWidth} grid items-center gap-10 pt-10 pb-16 md:pt-20 md:pb-24 lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-16`}
      >
        <div>
          <h1 className="max-w-[16ch] text-4xl leading-tight font-semibold tracking-tight text-balance md:text-5xl lg:text-6xl lg:leading-[1.05]">
            Salon khusus muslimah di Bojonggede
          </h1>
          <p className="mt-5 max-w-[52ch] text-base text-balance text-muted-foreground md:text-lg">
            Gunting, creambath, facial, lulur, sampai rias wisuda. Pilih jam yang masih kosong dari
            sini, nanti admin mengabari lewat WhatsApp.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" asChild>
              <Link to="/janji-temu">Buat janji temu</Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/#harga">Lihat harga</Link>
            </Button>
          </div>
        </div>
        <FreeHours state={state} onRetry={onRetry} />
      </div>
    </section>
  );
}

/** Kartu berisi jam kosong terdekat dari jadwal asli; tiap jam membuka formulir terisi. */
function FreeHours({ state, onRetry }: { state: FormState; onRetry: () => void }) {
  const free = state.status === "success" ? nextFreeDay(state.data.schedule) : null;
  return (
    <Card aria-label="Jam yang masih kosong" role="region" className="gap-0 p-5 sm:p-6">
      {state.status === "loading" && (
        <div role="status" aria-label="Memuat jadwal" className="space-y-3">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-5 w-40" />
          <div className="grid grid-cols-3 gap-2 pt-4">
            {Array.from({ length: 9 }, (_, index) => (
              <Skeleton key={index} className="h-16 rounded-lg" />
            ))}
          </div>
        </div>
      )}
      {state.status === "error" && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Jadwal belum bisa dimuat</h2>
          <p className="text-sm text-muted-foreground">{state.message}</p>
          <Button variant="outline" onClick={onRetry}>
            Coba lagi
          </Button>
        </div>
      )}
      {state.status === "success" && !free && (
        <>
          <h2 className="text-lg font-semibold">Jadwal sedang penuh</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Belum ada jam kosong sampai {dayLabel(state.data.schedule.lastDate)}. Silakan cek lagi
            nanti.
          </p>
        </>
      )}
      {free && (
        <>
          <h2 className="text-lg leading-tight font-semibold">{free.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{dayLabel(free.day.date)}</p>
          <ul className="mt-5 grid grid-cols-3 gap-2">
            {free.day.slots.map((slot) => {
              const open = slotBookable(slot);
              const content = (
                <>
                  <span className="text-lg leading-none font-semibold tabular">
                    {timeLabel(slot.time)}
                  </span>
                  {slot.state !== "OPEN" && (
                    <span className="text-xs leading-none text-muted-foreground">
                      {SLOT_STATE_LABEL[slot.state]}
                    </span>
                  )}
                </>
              );
              const base = "flex h-16 flex-col items-center justify-center gap-1.5 rounded-lg";
              return (
                <li key={slot.time}>
                  {open ? (
                    <Link
                      to={`/janji-temu?tanggal=${free.day.date}&jam=${slot.time}`}
                      className={cn(
                        base,
                        "border bg-background shadow-xs transition-colors hover:bg-primary hover:text-primary-foreground [&:hover_span]:text-primary-foreground",
                      )}
                    >
                      {content}
                    </Link>
                  ) : (
                    <span
                      className={cn(base, "border border-dashed bg-muted/50 text-muted-foreground")}
                    >
                      {content}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          <Link
            to="/janji-temu"
            className="mt-3 -mb-2 inline-flex min-h-11 items-center gap-2 text-sm font-medium underline-offset-4 hover:underline"
          >
            <CalendarDays className="size-4" aria-hidden />
            Lihat hari lain
          </Link>
        </>
      )}
    </Card>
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
      className="scroll-mt-20 border-t py-16 md:py-24"
      aria-labelledby="harga-judul"
    >
      <div className={publicWidth}>
        <div className="max-w-2xl">
          <h2 id="harga-judul" className="text-3xl font-semibold tracking-tight md:text-4xl">
            Layanan dan harga
          </h2>
          <p className="mt-3 text-muted-foreground">
            Yang tertulis sebagai rentang dipastikan di salon sebelum dikerjakan. Ketuk satu layanan
            untuk langsung memilih jamnya.
          </p>
        </div>

        {state.status === "loading" && (
          <Skeleton
            className="mt-8 h-96 rounded-xl"
            role="status"
            aria-label="Memuat daftar harga"
          />
        )}
        {state.status === "error" && (
          <div className="mt-8 flex flex-col items-start gap-4 rounded-xl border bg-card p-6 shadow-xs">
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
                    "lg:h-auto lg:min-h-9 lg:justify-start lg:border-transparent lg:py-2 lg:text-left lg:whitespace-normal lg:shadow-none",
                    item.id === group.id
                      ? "lg:bg-muted lg:text-foreground"
                      : "lg:bg-transparent lg:text-muted-foreground lg:hover:bg-muted/50 lg:hover:text-foreground",
                  )}
                >
                  {item.title}
                </button>
              ))}
            </div>
            <div className="rounded-xl border bg-card px-5 pt-5 pb-2 shadow-xs md:px-6 md:pt-6 md:pb-3">
              <h3 className="text-lg font-semibold">{group.title}</h3>
              <ul className="mt-2 grid md:grid-cols-2 md:gap-x-12">
                {group.rows.map((row) => (
                  <li key={row.key} className="border-t first:border-t-0 md:nth-2:border-t-0">
                    <Link
                      to={`/janji-temu?layanan=${row.key}`}
                      className="group flex min-h-14 items-center gap-3 py-2.5"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm leading-snug font-medium underline-offset-4 group-hover:underline">
                          {row.title}
                        </span>
                        {row.contents && (
                          <span className="mt-0.5 block text-sm text-muted-foreground">
                            {row.contents}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 text-sm font-medium tabular">{row.price}</span>
                      <ArrowRight
                        className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-foreground"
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
    <section
      id="cara"
      className="scroll-mt-20 border-t py-16 md:py-24"
      aria-labelledby="cara-judul"
    >
      <div className={publicWidth}>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <h2 id="cara-judul" className="text-3xl font-semibold tracking-tight md:text-4xl">
            Cara membuat janji temu
          </h2>
          <Button asChild>
            <Link to="/janji-temu">Mulai pilih jam</Link>
          </Button>
        </div>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title}>
              <Card className="h-full gap-3 shadow-xs">
                <CardHeader>
                  <span
                    className="mb-2 inline-flex size-8 items-center justify-center rounded-md border bg-muted text-sm font-semibold tabular"
                    aria-hidden
                  >
                    {index + 1}
                  </span>
                  <CardTitle>{step.title}</CardTitle>
                  <CardDescription>{step.text}</CardDescription>
                </CardHeader>
              </Card>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Hours({ state, onAsk }: { state: FormState; onAsk?: () => void }) {
  const schedule = state.status === "success" ? state.data.schedule : null;
  const closed = schedule ? closedDays(schedule) : [];
  return (
    <section id="jam" className="scroll-mt-20 border-t py-16 md:py-24" aria-labelledby="jam-judul">
      <div className={`${publicWidth} grid gap-10 lg:grid-cols-[minmax(0,1fr)_26rem] lg:gap-16`}>
        <div>
          <h2 id="jam-judul" className="text-3xl font-semibold tracking-tight md:text-4xl">
            Jam reservasi
          </h2>
          <p className="mt-3 text-muted-foreground">
            Janji pertama dan terakhir yang bisa dipesan setiap hari.
          </p>
          {schedule ? (
            <>
              <dl className="mt-6 border-t">
                {bookingHours(schedule).map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-4 border-b py-3.5"
                  >
                    <dt className="text-sm font-medium">
                      {row.label}
                      {row.today && (
                        <Badge variant="success" className="ml-3 align-middle">
                          Hari ini
                        </Badge>
                      )}
                    </dt>
                    <dd className="text-sm font-medium tabular">
                      {timeLabel(row.first)}–{timeLabel(row.last)}
                    </dd>
                  </div>
                ))}
              </dl>
              {closed.length > 0 && (
                <p className="mt-4 text-sm text-muted-foreground">Tutup: {closed.join("; ")}.</p>
              )}
            </>
          ) : (
            state.status === "loading" && <Skeleton className="mt-6 h-48 rounded-xl" />
          )}
        </div>
        <Card className="self-start shadow-xs">
          <CardHeader>
            <CardTitle className="text-lg">
              {onAsk ? "Masih ada yang mau ditanyakan?" : "Khusus wanita"}
            </CardTitle>
            <CardDescription>
              {onAsk
                ? "Tanya Shafwah menjawab soal perawatan, harga, dan jam buka kapan saja."
                : "Salon ini hanya menerima pelanggan wanita. Lokasinya di Bojonggede, Bogor."}
            </CardDescription>
          </CardHeader>
          {onAsk && (
            <CardContent>
              <Button variant="outline" onClick={onAsk}>
                <MessageCircle />
                Tanya Shafwah
              </Button>
            </CardContent>
          )}
        </Card>
      </div>
    </section>
  );
}
