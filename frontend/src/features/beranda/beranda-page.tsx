import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { ArrowRight, CalendarDays, Clock3, MapPin, MessageCircle, Scissors } from "lucide-react";
import { PublicFooter, PublicHeader, publicWidth } from "@/components/layout/public-layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { chatStatus } from "@/features/chat/api";
import { PublicChatPanel } from "@/features/chat/public-chat";
import { dayLabel, timeLabel } from "@/features/reservasi/appointment";
import { loadPublicForm } from "@/features/reservasi/api";
import { SLOT_STATE_LABEL, slotBookable, type Schedule } from "@/features/reservasi/schedule";
import { useRequest, type RequestState } from "@/hooks/use-request";
import { cn } from "@/lib/utils";
import salon from "@/salon.json";
import type { AppointmentOptions } from "@/types/api";
import { bookingHours, closedDays, nextFreeDay, priceGroups } from "./beranda";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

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
    <div className="public-site flex min-h-dvh flex-col bg-[linear-gradient(105deg,#113d2b_0%,#164b32_55%,#276044_100%)]">
      <PublicHeader blendWithHero onAsk={chatEnabled ? () => setChatOpen(true) : undefined} />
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
    <section className="relative isolate overflow-hidden text-[#fffdf9]">
      <img
        src="/images/shafwah-logo.png"
        width={512}
        height={512}
        alt=""
        aria-hidden="true"
        className="public-emblem-watermark pointer-events-none absolute top-[35%] -right-12 -z-10 size-[24rem] opacity-[0.14] sm:-top-28 sm:right-[-10rem] sm:size-[44rem] lg:-top-28 lg:right-[10%] lg:size-[46rem]"
      />
      <div
        className={`${publicWidth} grid min-h-[calc(100svh-73px)] content-center items-center gap-8 py-9 sm:min-h-0 sm:py-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.85fr)] lg:gap-16 lg:py-20`}
      >
        <div className="max-w-[610px]">
          <h1 className="public-heading text-[clamp(2.5rem,5vw,4.5rem)] leading-[1.07] text-balance">
            Salon Muslimah <span className="font-normal italic text-[#e8e1cc]">di Bojonggede.</span>
          </h1>
          <p className="mt-5 max-w-[50ch] text-base leading-relaxed text-[#f1f3e9]/85 md:text-lg">
            Gunting rambut, creambath, facial, lulur, hingga rias wisuda. Pilih perawatan dan jam
            kunjungan, lalu admin mengonfirmasi lewat WhatsApp.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button
              size="lg"
              className="min-h-12 bg-[#fffdf9] px-5 text-[#164b32] hover:bg-[#e8ede3]"
              asChild
            >
              <Link to="/janji-temu">Buat janji temu</Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="min-h-12 border-white/40 bg-transparent px-5 text-white hover:bg-white/10 hover:text-white"
              asChild
            >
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
    <Card
      aria-label="Jam yang masih kosong"
      role="region"
      className="gap-0 rounded-xl border border-white/25 bg-white/10 p-5 text-[#fffdf9] shadow-[0_16px_42px_-26px_#062b1b] backdrop-blur-[0.5px] sm:p-7"
    >
      {state.status === "loading" && (
        <div role="status" aria-label="Memuat jadwal" className="space-y-3">
          <Skeleton className="h-7 w-56 bg-white/15" />
          <Skeleton className="h-5 w-40 bg-white/15" />
          <div className="grid grid-cols-3 gap-2 pt-4">
            {Array.from({ length: 9 }, (_, index) => (
              <Skeleton key={index} className="h-14 rounded-md bg-white/15" />
            ))}
          </div>
        </div>
      )}
      {state.status === "error" && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Jadwal belum bisa dimuat</h2>
          <p className="text-sm text-white/70">{state.message}</p>
          <Button variant="outline" onClick={onRetry}>
            Coba lagi
          </Button>
        </div>
      )}
      {state.status === "success" && !free && (
        <>
          <h2 className="text-lg font-semibold">Jadwal sedang penuh</h2>
          <p className="mt-1.5 text-sm text-white/70">
            Belum ada jam kosong sampai {dayLabel(state.data.schedule.lastDate)}. Silakan cek lagi
            nanti.
          </p>
        </>
      )}
      {free && (
        <>
          <h2 className="public-heading text-2xl leading-tight md:text-3xl">{free.title}</h2>
          <p className="mt-1 text-sm text-white/70">{dayLabel(free.day.date)}</p>
          <ul className="mt-4 grid grid-cols-3 gap-2">
            {free.day.slots.map((slot) => {
              const open = slotBookable(slot);
              const content = (
                <>
                  <span className="text-base leading-none font-semibold tabular">
                    {timeLabel(slot.time)}
                  </span>
                  {slot.state !== "OPEN" && (
                    <span className="text-xs leading-none text-white/70">
                      {SLOT_STATE_LABEL[slot.state]}
                    </span>
                  )}
                </>
              );
              const base = "flex min-h-14 flex-col items-center justify-center gap-1.5 rounded-md";
              return (
                <li key={slot.time}>
                  {open ? (
                    <Link
                      to={`/janji-temu?tanggal=${free.day.date}&jam=${slot.time}`}
                      className={cn(
                        base,
                        "border border-white/25 bg-white/5 transition-colors hover:bg-[#fffdf9] hover:text-[#164b32] focus-visible:outline-2 focus-visible:outline-white [&:hover_span]:text-[#164b32]",
                      )}
                    >
                      {content}
                    </Link>
                  ) : (
                    <span
                      className={cn(
                        base,
                        "border border-dashed border-white/15 bg-black/10 text-white/65",
                      )}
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
      className="scroll-mt-24 overflow-clip bg-[#f6f5ee] py-12 md:py-20"
      aria-labelledby="harga-judul"
    >
      <div
        className={`${publicWidth} grid gap-8 lg:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] lg:gap-14`}
      >
        <div className="relative isolate min-w-0 lg:self-start">
          <Scissors
            aria-hidden
            strokeWidth={0.8}
            className="pointer-events-none absolute -bottom-6 -left-8 -z-10 size-28 -rotate-12 text-[#164b32]/[0.09] lg:-left-12 lg:size-36"
          />
          <h2 id="harga-judul" className="public-heading text-4xl leading-tight md:text-[2.8rem]">
            Layanan dan harga
          </h2>
          <p className="mt-3 max-w-[40ch] text-sm leading-relaxed text-muted-foreground md:text-base">
            Harga yang berupa rentang akan dipastikan di salon. Pilih perawatan untuk membuat janji
            temu.
          </p>
          {group && groups.length > 1 && (
            <ToggleGroup
              type="single"
              variant="outline"
              spacing={2}
              aria-label="Kategori layanan"
              className="mt-6 -mx-1 w-auto max-w-[calc(100%+0.5rem)] justify-start overflow-x-auto px-1 py-1 scrollbar-none lg:mx-0 lg:max-w-none lg:flex-col lg:items-stretch lg:overflow-visible lg:p-0"
              value={group.id}
              onValueChange={(value) => value && setSelected(value)}
            >
              {groups.map((item) => (
                <ToggleGroupItem
                  key={item.id}
                  value={item.id}
                  className="data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground lg:h-auto lg:min-h-9 lg:justify-start lg:border-transparent lg:py-2 lg:text-left lg:whitespace-normal lg:shadow-none"
                >
                  {item.title}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          )}
        </div>
        {state.status === "loading" && (
          <Skeleton className="h-72 rounded-lg" role="status" aria-label="Memuat daftar harga" />
        )}
        {state.status === "error" && (
          <Card className="flex flex-col items-start gap-4 p-6 shadow-xs">
            <p>Daftar harga belum bisa dimuat. {state.message}</p>
            <Button variant="outline" onClick={onRetry}>
              Coba lagi
            </Button>
          </Card>
        )}
        {group && (
          <div className="min-w-0 self-start border-y border-[#d1d7ca]">
            <h3 className="public-heading border-b border-[#d1d7ca] py-4 text-2xl md:text-3xl">
              {group.title}
            </h3>
            <ul className={cn("grid", group.rows.length > 6 && "md:grid-cols-2 md:gap-x-10")}>
              {group.rows.map((row) => (
                <li key={row.key} className="border-b border-[#dce1d5] last:border-b-0">
                  <Link
                    to={`/janji-temu?layanan=${row.key}`}
                    className="group flex min-h-16 items-center gap-3 py-3 hover:text-primary"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-base leading-snug font-medium underline-offset-4 group-hover:underline">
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
      className="scroll-mt-24 overflow-clip border-y border-[#dce1d5] bg-[#eff1e8] py-12 md:py-20"
      aria-labelledby="cara-judul"
    >
      <div
        className={`${publicWidth} grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.72fr)] lg:items-center lg:gap-20`}
      >
        <div className="relative isolate lg:order-2">
          <CalendarDays
            aria-hidden
            strokeWidth={0.7}
            className="pointer-events-none absolute -right-3 -top-8 -z-10 size-40 rotate-6 text-[#164b32]/[0.07]"
          />
          <h2
            id="cara-judul"
            className="public-heading max-w-[13ch] text-4xl leading-tight md:text-5xl"
          >
            Cara membuat janji temu
          </h2>
          <Button asChild className="mt-6">
            <Link to="/janji-temu">Mulai pilih jam</Link>
          </Button>
        </div>
        <div className="lg:order-1">
          <ol className="border-t border-[#d0d7ca]">
            {STEPS.map((step, index) => (
              <li
                key={step.title}
                className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-3 border-b border-[#d0d7ca] py-5 sm:grid-cols-[3.25rem_minmax(0,1fr)] sm:gap-5"
              >
                <span className="public-heading pt-0.5 text-3xl text-primary" aria-hidden>
                  {index + 1}.
                </span>
                <div>
                  <h3 className="text-lg font-semibold">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {step.text}
                  </p>
                </div>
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
    <section
      id="jam"
      className="relative isolate scroll-mt-24 overflow-clip bg-[#f6f5ee] py-12 md:py-20"
      aria-labelledby="jam-judul"
    >
      <Clock3
        aria-hidden
        strokeWidth={0.65}
        className="pointer-events-none absolute -bottom-10 -left-10 -z-10 size-48 -rotate-12 text-[#164b32]/[0.06] md:-bottom-16 md:left-6 md:size-56"
      />
      <div
        className={`${publicWidth} grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-center lg:gap-20`}
      >
        <div>
          <h2 id="jam-judul" className="public-heading text-4xl leading-tight md:text-5xl">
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
        <Card className="self-start rounded-none border-0 border-l-2 border-primary/35 bg-transparent shadow-none lg:ml-4">
          <CardHeader>
            <CardTitle className="text-lg">
              {onAsk ? "Masih ada yang mau ditanyakan?" : "Khusus wanita"}
            </CardTitle>
            <CardDescription>
              {onAsk
                ? "Tanya Shafwah menjawab soal perawatan, harga, dan jam buka kapan saja."
                : `Salon ini hanya menerima pelanggan wanita. Lokasinya di ${salon.street}, ${salon.locality}.`}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {onAsk && (
              <Button variant="outline" onClick={onAsk}>
                <MessageCircle />
                Tanya Shafwah
              </Button>
            )}
            <Button asChild variant="outline">
              <a href={salon.mapsUrl} target="_blank" rel="noreferrer">
                <MapPin />
                Buka di Google Maps
              </a>
            </Button>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
