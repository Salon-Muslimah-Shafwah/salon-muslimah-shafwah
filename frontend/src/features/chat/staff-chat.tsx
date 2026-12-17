import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { MessageCircle, Tags, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { loadCatalog } from "@/features/menu/api";
import { useRequest } from "@/hooks/use-request";
import type { Catalog } from "@/types/api";
import { askChatAsStaff, chatStatus } from "./api";
import { STAFF_SUGGESTIONS, withoutAdminLink } from "./chat";
import { ChatPanel } from "./chat-panel";
import { mentionsPrice, menuHint } from "./menu-match";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";

/**
 * Tombol dan panel "Tanya" di bar atas aplikasi. Terpasang di AppShell, jadi percakapan tetap ada
 * saat pindah halaman dan hilang saat keluar.
 */
export function StaffChat() {
  const navigate = useNavigate();
  const status = useRequest("chat-status", chatStatus);
  const [open, setOpen] = useState(false);
  const [catalog, setCatalog] = useState<Catalog | null>(null);

  // Dimuat ulang setiap panel dibuka, supaya harga yang baru diubah langsung terbaca.
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    loadCatalog(controller.signal).then(setCatalog, () => {
      // Tanpa katalog, kartu harga diganti pengingat untuk mengecek Menu & Harga.
    });
    return () => controller.abort();
  }, [open]);

  if (status.state.status !== "success" || !status.state.data.enabled) return null;

  function goTo(path: string) {
    setOpen(false);
    void navigate(path);
  }

  return (
    <>
      <Button
        variant="outline"
        className="hidden md:inline-flex"
        onClick={() => setOpen(true)}
        title="Tanya soal layanan, perawatan, atau promo"
      >
        <MessageCircle />
        Tanya
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="text-muted-foreground md:hidden"
        onClick={() => setOpen(true)}
        aria-label="Tanya Shafwah"
      >
        <MessageCircle />
      </Button>
      <ChatPanel
        open={open}
        onOpenChange={setOpen}
        ask={askChatAsStaff}
        description="Dijawab layanan AI di luar salon. Jangan tulis nama atau nomor HP pelanggan."
        greeting="Halo! Silakan tanya soal layanan, perawatan yang cocok, promo, atau jam buka salon. Kalau harganya berbeda, ikuti kartu Harga di kasir."
        suggestions={STAFF_SUGGESTIONS}
        failure="Chatbot sedang tidak bisa dihubungi. Coba lagi sebentar lagi."
        reserveLabel="Buka halaman Reservasi"
        onReserve={() => goTo("/reservasi")}
        formatAnswer={withoutAdminLink}
        renderExtra={({ question = "", text }) => (
          <PriceHint
            question={question}
            answer={text}
            catalog={catalog}
            onOpenMenu={() => goTo("/menu")}
          />
        )}
      />
    </>
  );
}

/** Harga resmi untuk menu yang dibahas, plus peringatan bila chatbot menyebut menu nonaktif. */
function PriceHint({
  question,
  answer,
  catalog,
  onOpenMenu,
}: {
  question: string;
  answer: string;
  catalog: Catalog | null;
  onOpenMenu: () => void;
}) {
  const hint = useMemo(
    () => (catalog ? menuHint(question, answer, catalog) : null),
    [question, answer, catalog],
  );
  const items = hint?.items ?? [];
  const inactive = hint?.inactive ?? [];

  if (items.length === 0 && inactive.length === 0) {
    if (!mentionsPrice(answer)) return null;
    return (
      <p className="max-w-[85%] px-1 text-xs text-muted-foreground">
        Harga di atas belum tentu terbaru. Cek dulu di{" "}
        <Button
          type="button"
          variant="link"
          onClick={onOpenMenu}
          className="h-auto p-0 underline md:h-auto"
        >
          Menu & Harga
        </Button>
        .
      </p>
    );
  }

  return (
    <div className="max-w-[85%] space-y-2">
      {items.length > 0 && (
        <Card role="region" aria-label="Harga di kasir" className="gap-0 p-3 shadow-xs">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
            <Tags className="size-3.5" aria-hidden />
            Harga di kasir
          </p>
          <ul className="mt-2 space-y-2">
            {items.map((item) => (
              <li key={item.key} className="text-sm">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 break-words">{item.title}</span>
                  <span className="shrink-0 font-semibold tabular">{item.price}</span>
                </span>
                {item.contents && (
                  <span className="block text-xs text-muted-foreground">{item.contents}</span>
                )}
              </li>
            ))}
          </ul>
          {hint && hint.more > 0 && (
            <Button
              type="button"
              variant="link"
              onClick={onOpenMenu}
              className="mt-2 h-auto p-0 text-xs underline md:h-auto"
            >
              {hint.more} menu lain di Menu & Harga
            </Button>
          )}
        </Card>
      )}
      {inactive.length > 0 && (
        <Alert className="[&>svg]:text-warning">
          <TriangleAlert aria-hidden />
          <AlertDescription>
            <span className="min-w-0">
              Sudah nonaktif di kasir, jangan ditawarkan: {inactive.join(", ")}.
            </span>
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
