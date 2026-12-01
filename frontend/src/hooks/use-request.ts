import { useEffect, useEffectEvent, useState } from "react";
import { errorMessage } from "@/lib/errors";

export type RequestState<T> =
  { status: "loading" } | { status: "error"; message: string } | { status: "success"; data: T };

/**
 * Muat data sekali per `key`. Mengembalikan state loading/error/success
 * beserta `retry` untuk tombol "Coba lagi".
 */
export function useRequest<T>(key: string, load: (signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<RequestState<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const run = useEffectEvent((signal: AbortSignal) => load(signal));

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });
    run(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ status: "success", data });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setState({ status: "error", message: errorMessage(error) });
      },
    );
    return () => controller.abort();
  }, [key, attempt]);

  return { state, retry: () => setAttempt((value) => value + 1) };
}
