import { useEffect, useEffectEvent, useRef, useState } from "react";
import { errorMessage } from "@/lib/errors";

export type RequestState<T> =
  { status: "loading" } | { status: "error"; message: string } | { status: "success"; data: T };

/**
 * Muat data sekali per `key`. Mengembalikan state loading/error/success
 * beserta `retry` untuk tombol "Coba lagi" dan `refresh` untuk memuat ulang
 * setelah menyimpan tanpa mengosongkan tampilan (data lama tetap tampil).
 */
export function useRequest<T>(key: string, load: (signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<RequestState<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const silent = useRef(false);
  const run = useEffectEvent((signal: AbortSignal) => load(signal));

  useEffect(() => {
    const controller = new AbortController();
    if (!silent.current) setState({ status: "loading" });
    silent.current = false;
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

  return {
    state,
    retry: () => setAttempt((value) => value + 1),
    refresh: () => {
      silent.current = true;
      setAttempt((value) => value + 1);
    },
  };
}
