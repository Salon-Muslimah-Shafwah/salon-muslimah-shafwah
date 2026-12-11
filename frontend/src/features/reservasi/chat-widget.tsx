import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { CalendarCheck, LoaderCircle, MessageCircle, SendHorizontal, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { breakpoints, useMediaQuery } from "@/hooks/use-media-query";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { askChat } from "./api";
import {
  appendMessage,
  CHAT_MAX_LENGTH,
  CHAT_SUGGESTIONS,
  cleanMessage,
  linkParts,
  type ChatMessage,
} from "./chat";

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

/**
 * Panel "Tanya Shafwah": percakapan dengan chatbot salon lewat `POST /public/chat`.
 * Bila chatbot menawarkan reservasi, tombol membawa pelanggan ke formulir di halaman ini.
 */
export function ChatPanel({
  open,
  onOpenChange,
  onReserve,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReserve: () => void;
}) {
  const desktop = useMediaQuery(breakpoints.md);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, sending]);

  async function send(raw: string) {
    const message = cleanMessage(raw);
    if (!message || sending) return;
    setText("");
    setMessages((list) => appendMessage(list, { role: "user", text: message }));
    setSending(true);
    try {
      const reply = await askChat(message);
      setMessages((list) =>
        appendMessage(list, { role: "bot", text: reply.answer, reservation: reply.reservation }),
      );
    } catch (caught) {
      setMessages((list) =>
        appendMessage(list, {
          role: "error",
          text: errorMessage(caught, "Chatbot sedang tidak bisa dihubungi. Silakan isi formulir."),
        }),
      );
    } finally {
      setSending(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void send(text);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={desktop ? "right" : "bottom"}
        className={cn(
          "flex flex-col gap-0 p-0",
          desktop
            ? "data-[side=right]:w-[min(420px,100vw)] data-[side=right]:sm:max-w-none"
            : "rounded-none data-[side=bottom]:h-dvh",
        )}
      >
        <SheetHeader className="border-b px-5 py-4">
          <SheetTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="size-5 text-tone-violet" aria-hidden />
            Tanya Shafwah
          </SheetTitle>
          <SheetDescription>
            Dijawab otomatis dari info salon. Jadwal tetap dikonfirmasi admin.
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
          <Bubble role="bot">
            Halo! Silakan tanya soal layanan, harga, atau jam buka salon. Untuk booking, isi
            formulir reservasi di halaman ini.
          </Bubble>
          {messages.length === 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {CHAT_SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => void send(suggestion)}
                  className="rounded-full border bg-card px-3 py-1.5 text-sm transition-colors hover:border-primary/50"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          )}
          {messages.map((message) => (
            <div key={message.id} className="space-y-2">
              <Bubble role={message.role}>
                {message.role === "user" ? message.text : <Linked text={message.text} />}
              </Bubble>
              {message.reservation && (
                <Button className="ml-1" onClick={onReserve}>
                  <CalendarCheck />
                  Isi formulir reservasi
                </Button>
              )}
            </div>
          ))}
          {sending && (
            <Bubble role="bot">
              <span className="flex items-center gap-2 text-muted-foreground">
                <LoaderCircle className="size-4 animate-spin" aria-hidden />
                Sedang menjawab…
              </span>
            </Bubble>
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={submit}
          className="flex items-center gap-2 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        >
          <Input
            aria-label="Pertanyaan untuk chatbot"
            placeholder="Tulis pertanyaan…"
            maxLength={CHAT_MAX_LENGTH}
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="h-11"
          />
          <Button
            type="submit"
            size="icon"
            className="size-11 shrink-0"
            aria-label="Kirim pertanyaan"
            disabled={sending || !cleanMessage(text)}
          >
            <SendHorizontal />
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function Bubble({ role, children }: { role: ChatMessage["role"]; children: ReactNode }) {
  return (
    <div className={cn("flex", role === "user" && "justify-end")}>
      <p
        className={cn(
          "max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap",
          role === "user" && "rounded-br-md bg-primary text-primary-foreground",
          role === "bot" && "rounded-bl-md bg-muted",
          role === "error" && "rounded-bl-md bg-destructive/10 text-destructive",
        )}
      >
        {children}
      </p>
    </div>
  );
}

function Linked({ text }: { text: string }) {
  return (
    <>
      {linkParts(text).map((part, index) =>
        part.kind === "link" ? (
          <a
            key={index}
            href={part.value}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-primary underline underline-offset-2 break-all"
          >
            {part.value}
          </a>
        ) : (
          <span key={index}>{part.value}</span>
        ),
      )}
    </>
  );
}
