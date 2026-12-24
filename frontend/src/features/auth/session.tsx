import { createContext, use, useEffect, useState, type ReactNode } from "react";
import { clearDraft } from "@/features/kasir/draft";
import { api } from "@/lib/api";
import { errorMessage, isUnauthorized } from "@/lib/errors";
import type { Admin } from "@/types/api";

type SessionState =
  | { status: "loading" }
  /** `notice`: alasan keluar yang ditampilkan di halaman masuk. */
  | { status: "anonymous"; notice?: string }
  | { status: "error"; message: string }
  | { status: "authenticated"; admin: Admin };

interface SessionValue {
  state: SessionState;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  /** Akun berubah tanpa memutus sesi (ganti nama atau nama pengguna). */
  updateAdmin: (admin: Admin) => void;
  /** Sesi sudah dicabut server: kembali ke halaman masuk dengan penjelasan. */
  endSession: (notice: string) => void;
  reload: () => void;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    api.get<Admin>("/me").then(
      ({ data }) => active && setState({ status: "authenticated", admin: data }),
      (error: unknown) => {
        if (!active) return;
        setState(
          isUnauthorized(error)
            ? { status: "anonymous" }
            : { status: "error", message: errorMessage(error) },
        );
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  // Sesi kedaluwarsa (8 jam) atau dicabut: kembali ke halaman masuk.
  useEffect(() => {
    const id = api.interceptors.response.use(undefined, (error: unknown) => {
      if (isUnauthorized(error)) setState({ status: "anonymous" });
      return Promise.reject(error);
    });
    return () => api.interceptors.response.eject(id);
  }, []);

  const value: SessionValue = {
    state,
    async login(username, password) {
      const { data } = await api.post<Admin>("/auth/login", { username, password });
      setState({ status: "authenticated", admin: data });
    },
    async logout() {
      try {
        await api.post("/auth/logout", {});
      } finally {
        // Keluar dengan sengaja: pesanan (dan nama pelanggannya) tidak ditinggal di perangkat.
        clearDraft();
        setState({ status: "anonymous" });
      }
    },
    updateAdmin: (admin) => setState({ status: "authenticated", admin }),
    endSession: (notice) => setState({ status: "anonymous", notice }),
    reload: () => {
      setState({ status: "loading" });
      setAttempt((value) => value + 1);
    },
  };

  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession() {
  const value = use(SessionContext);
  if (!value) throw new Error("useSession harus dipakai di dalam SessionProvider.");
  return value;
}

export function useAdmin() {
  const { state } = useSession();
  if (state.status !== "authenticated") throw new Error("Admin belum masuk.");
  return state.admin;
}

/** Keterangan di bawah judul halaman, dengan label wajib bila databasenya berisi data contoh. */
export function useDataNotice(text: string, label = "Data contoh (sintetis) untuk prototipe") {
  return useAdmin().demoData ? `${text} · ${label}` : text;
}
