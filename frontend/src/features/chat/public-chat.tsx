import { ArrowRight, MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { askChat } from "./api";
import { CHAT_SUGGESTIONS } from "./chat";
import { ChatPanel } from "./chat-panel";

/** Baris ajakan di dekat formulir: membuka panel chat. */
export function ChatInvite({ onOpen, className }: { onOpen: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "flex w-full items-center gap-3 rounded-2xl border bg-card px-4 py-3.5 text-left transition-colors hover:border-primary/60",
        className,
      )}
    >
      <MessageCircle className="size-5 shrink-0 text-primary" aria-hidden />
      <span className="min-w-0 flex-1 leading-snug">
        <span className="block font-semibold">Ada pertanyaan dulu?</span>
        <span className="block text-sm text-muted-foreground">
          Tanya soal perawatan, harga, atau jam buka.
        </span>
      </span>
      <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  );
}

/** Panel pelanggan di `/janji-temu`: tawaran reservasi membawa ke formulir di halaman itu. */
export function PublicChatPanel({
  open,
  onOpenChange,
  onReserve,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReserve: () => void;
}) {
  return (
    <ChatPanel
      open={open}
      onOpenChange={onOpenChange}
      ask={askChat}
      description="Dijawab otomatis dari info salon. Jadwal tetap dikonfirmasi admin."
      greeting="Halo! Silakan tanya soal layanan, harga, atau jam buka salon. Untuk booking, isi formulir reservasi di halaman ini."
      suggestions={CHAT_SUGGESTIONS}
      failure="Chatbot sedang tidak bisa dihubungi. Silakan isi formulir."
      reserveLabel="Isi formulir reservasi"
      onReserve={onReserve}
    />
  );
}
