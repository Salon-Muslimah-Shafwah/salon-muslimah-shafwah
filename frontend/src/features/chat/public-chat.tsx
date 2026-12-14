import { MessageCircle, Sparkles } from "lucide-react";
import { askChat } from "./api";
import { CHAT_SUGGESTIONS } from "./chat";
import { ChatPanel } from "./chat-panel";

/** Kartu ajakan di atas formulir: membuka panel chat. */
export function ChatInvite({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="mb-4 flex w-full items-center gap-3 rounded-2xl border bg-card p-4 text-left shadow-card transition-colors hover:border-primary/50"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-tone-violet-soft text-tone-violet">
        <Sparkles className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Ada pertanyaan dulu?</span>
        <span className="block text-sm text-muted-foreground">
          Tanya Shafwah soal layanan, harga, atau jam buka.
        </span>
      </span>
      <MessageCircle className="size-5 shrink-0 text-primary" aria-hidden />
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
