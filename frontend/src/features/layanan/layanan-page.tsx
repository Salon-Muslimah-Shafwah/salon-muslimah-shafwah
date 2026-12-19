import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { PublicFooter, PublicHeader, publicWidth } from "@/components/layout/public-layout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { priceGroups } from "@/features/beranda/beranda";
import { PriceRows } from "@/features/beranda/price-rows";
import { chatStatus } from "@/features/chat/api";
import { PublicChatPanel } from "@/features/chat/public-chat";
import { loadOptions } from "@/features/reservasi/api";
import { useRequest } from "@/hooks/use-request";

/** Semua layanan dan harga di satu halaman; tautannya dipasang di Google Maps. */
export function LayananPage() {
  const navigate = useNavigate();
  const { state, retry } = useRequest("layanan", loadOptions);
  const chat = useRequest("chat-status", chatStatus);
  const chatEnabled = chat.state.status === "success" && chat.state.data.enabled;
  const [chatOpen, setChatOpen] = useState(false);
  const options = state.status === "success" ? state.data : null;
  const groups = useMemo(() => (options ? priceGroups(options) : []), [options]);

  function jump(id: string) {
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const heading = document.getElementById(`layanan-${id}`);
    heading?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
    heading?.focus({ preventScroll: true });
  }

  return (
    <div className="public-site flex min-h-dvh flex-col bg-[#f6f5ee]">
      <PublicHeader onAsk={chatEnabled ? () => setChatOpen(true) : undefined} />
      <main className={`${publicWidth} flex-1 py-10 md:py-16`}>
        <h1 className="public-heading text-5xl leading-[1.05] md:text-6xl">Layanan dan harga</h1>
        <p className="mt-4 max-w-[56ch] text-base leading-relaxed text-muted-foreground md:text-lg">
          Semua perawatan di Salon Muslimah Shafwah, Bojonggede. Harga yang berupa rentang akan
          dipastikan di salon. Pilih perawatan untuk membuat janji temu.
        </p>
        {state.status === "loading" && (
          <div role="status" aria-label="Memuat daftar layanan" className="mt-10 space-y-4">
            <Skeleton className="h-11 max-w-md rounded-md" />
            <Skeleton className="h-96 rounded-lg" />
          </div>
        )}
        {state.status === "error" && (
          <Card className="mt-10 flex flex-col items-start gap-4 p-6 shadow-xs">
            <p>Daftar layanan belum bisa dimuat. {state.message}</p>
            <Button variant="outline" onClick={retry}>
              Coba lagi
            </Button>
          </Card>
        )}
        {groups.length > 1 && (
          <nav aria-label="Kategori layanan" className="mt-7 flex flex-wrap gap-2">
            {groups.map((group) => (
              <Button
                key={group.id}
                variant="outline"
                className="min-h-11"
                onClick={() => jump(group.id)}
              >
                {group.title}
              </Button>
            ))}
          </nav>
        )}
        {groups.map((group) => (
          <section
            key={group.id}
            aria-labelledby={`layanan-${group.id}`}
            className="mt-12 md:mt-16"
          >
            <h2
              id={`layanan-${group.id}`}
              tabIndex={-1}
              className="public-heading scroll-mt-24 border-b border-[#d1d7ca] pb-4 text-3xl outline-none md:text-4xl"
            >
              {group.title}
            </h2>
            <PriceRows rows={group.rows} />
          </section>
        ))}
        {groups.length > 0 && (
          <div className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-4 border-t border-[#d1d7ca] pt-8">
            <p className="text-lg font-medium">Sudah tahu mau perawatan apa?</p>
            <Button asChild size="lg" className="min-h-12 px-5">
              <Link to="/janji-temu">Buat janji temu</Link>
            </Button>
          </div>
        )}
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
