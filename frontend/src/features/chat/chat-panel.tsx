import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { CalendarCheck, LoaderCircle, MessageCircle, SendHorizontal } from "lucide-react";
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
import { newUuid } from "@/lib/uuid";
import type { ChatReply } from "@/types/api";
import {
  answerParts,
  appendMessage,
  CHAT_MAX_LENGTH,
  cleanMessage,
  type ChatMessage,
} from "./chat";

/**
 * Panel "Tanya Shafwah": percakapan dengan chatbot salon, dipakai pelanggan (`public-chat.tsx`)
 * dan kasir (`staff-chat.tsx`). Percakapan hanya hidup di memori selama komponen terpasang.
 */
export function ChatPanel({
  open,
  onOpenChange,
  ask,
  description,
  greeting,
  suggestions,
  failure,
  reserveLabel,
  onReserve,
  formatAnswer = (answer) => answer,
  renderExtra,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ask: (message: string, sessionId: string) => Promise<ChatReply>;
  description: string;
  greeting: string;
  suggestions: string[];
  /** Pesan bila galat tidak membawa pesan dari server (misalnya koneksi putus). */
  failure: string;
  reserveLabel: string;
  onReserve: () => void;
  formatAnswer?: (answer: string) => string;
  /** Isi tambahan di bawah jawaban bot. */
  renderExtra?: (message: ChatMessage) => ReactNode;
}) {
  const desktop = useMediaQuery(breakpoints.md);
  const [sessionId] = useState(newUuid);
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
      const reply = await ask(message, sessionId);
      setMessages((list) =>
        appendMessage(list, {
          role: "bot",
          text: reply.answer,
          reservation: reply.reservation,
          question: message,
        }),
      );
    } catch (caught) {
      setMessages((list) =>
        appendMessage(list, {
          role: "error",
          text: errorMessage(caught, failure),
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
            <MessageCircle className="size-5 text-primary" aria-hidden />
            Tanya Shafwah
          </SheetTitle>
          <SheetDescription>{description}</SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
          <Bubble role="bot">{greeting}</Bubble>
          {messages.length === 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {suggestions.map((suggestion) => (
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
                {message.role === "bot" ? (
                  <Answer text={formatAnswer(message.text)} />
                ) : (
                  message.text
                )}
              </Bubble>
              {message.role === "bot" && renderExtra?.(message)}
              {message.reservation && (
                <Button className="ml-1" onClick={onReserve}>
                  <CalendarCheck />
                  {reserveLabel}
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
          "max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap",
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

function Answer({ text }: { text: string }) {
  return answerParts(text).map((part, index) => {
    if (part.kind === "bold") return <strong key={index}>{part.value}</strong>;
    if (part.kind === "text") return <span key={index}>{part.value}</span>;
    return (
      <a
        key={index}
        href={part.href}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium break-words text-primary underline underline-offset-2"
      >
        {part.label}
      </a>
    );
  });
}
