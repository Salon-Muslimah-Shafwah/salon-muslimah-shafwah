import { demoData } from "../lib/environment.js";
import { z } from "zod";
import { normalizePhone } from "../lib/rules.js";

/**
 * Satu-satunya file yang mengenal WAHA (gateway WhatsApp tidak resmi, login scan QR). Untuk pindah ke
 * layanan lain, cukup ganti isi file ini. Kunci API hanya ada di server.
 */
const SESSION = "default";
const TIMEOUT_MS = 15_000;
/** Jeda setelah WhatsApp menolak memulai chat baru, bila gateway tidak menyebut kapan berakhir. */
const RESTRICTED_MS = 30 * 60_000;

export type WhatsappConfig = {
  url: string;
  key: string;
  mode: "test" | "live";
  testNumbers: string[];
};

/** null = fitur tidak dipakai. Hanya tulisan "live" yang mengirim ke semua nomor. */
export function whatsappConfig(): WhatsappConfig | null {
  const url = process.env.WHATSAPP_URL?.trim();
  const key = process.env.WHATSAPP_API_KEY?.trim();
  if (!url || !key) return null;
  return {
    url: url.replace(/\/+$/, ""),
    key,
    // Nomor di data contoh bisa milik orang lain, jadi "live" hanya berlaku di database sungguhan.
    mode:
      process.env.WHATSAPP_MODE?.trim().toLowerCase() === "live" && !demoData() ? "live" : "test",
    testNumbers: (process.env.WHATSAPP_TEST_NUMBERS ?? "")
      .split(",")
      .map((value) => normalizePhone(value))
      .filter(Boolean),
  };
}

/**
 * OFFLINE = permintaan pasti belum diproses, aman dicoba lagi. UNCERTAIN = mungkin sudah terkirim.
 * RESTRICTED = WhatsApp membatasi nomor ini. UNKNOWN_NUMBER = penerima tidak memakai WhatsApp.
 */
type FailureKind = "OFFLINE" | "UNCERTAIN" | "RESTRICTED" | "REJECTED" | "UNKNOWN_NUMBER";
export class GatewayError extends Error {
  constructor(
    public kind: FailureKind,
    message: string,
    public status?: number,
  ) {
    super(message);
  }
}

/** Galat jaringan sebelum permintaan sampai ke gateway. */
const NOT_SENT = [
  "ECONNREFUSED",
  "ENOTFOUND",
  "EAI_AGAIN",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "UND_ERR_CONNECT_TIMEOUT",
];

async function call(path: string, method = "GET", body?: unknown): Promise<unknown> {
  const config = whatsappConfig();
  if (!config) throw new GatewayError("OFFLINE", "belum diatur");
  let response: Response;
  let text: string;
  try {
    response = await fetch(`${config.url}${path}`, {
      method,
      headers: {
        "x-api-key": config.key,
        accept: "application/json",
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    text = await response.text();
  } catch (error) {
    const cause = error instanceof Error ? (error.cause as { code?: string } | undefined) : null;
    throw new GatewayError(
      cause?.code && NOT_SENT.includes(cause.code) ? "OFFLINE" : "UNCERTAIN",
      cause?.code ?? (error instanceof Error ? error.name : "fetch gagal"),
    );
  }
  if (!response.ok) {
    // 463 = dilarang memulai chat baru sementara, 475 = kuota chat baru habis.
    if (/server returned error (463|475)\b/.test(text)) {
      restrictedUntil = Date.now() + RESTRICTED_MS;
      throw new GatewayError("RESTRICTED", "nomor dibatasi WhatsApp", response.status);
    }
    throw new GatewayError("REJECTED", `HTTP ${response.status}`, response.status);
  }
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    throw new GatewayError("UNCERTAIN", "jawaban bukan JSON");
  }
}

export type GatewayState =
  "UNREACHABLE" | "DISCONNECTED" | "STARTING" | "SCAN" | "PASSKEY" | "CONNECTED" | "FAILED";
const STATES: Record<string, GatewayState> = {
  STOPPED: "DISCONNECTED",
  STARTING: "STARTING",
  SCAN_QR_CODE: "SCAN",
  PASSKEY_REQUIRED: "PASSKEY",
  PASSKEY_CONFIRMATION_REQUIRED: "PASSKEY",
  WORKING: "CONNECTED",
  FAILED: "FAILED",
};
export interface GatewayStatus {
  state: GatewayState;
  /** Nomor yang login, format 08…/62…; null bila belum diketahui. */
  phone: string | null;
  name: string | null;
  /** WhatsApp sedang membatasi nomor ini: antrean berhenti sampai `until` (null = tidak diketahui). */
  restriction: { until: Date | null } | null;
}

const sessionSchema = z.object({
  status: z.string(),
  me: z
    .object({
      id: z.string().nullish(),
      jid: z.string().nullish(),
      pushName: z.string().nullish(),
      reachoutTimelock: z
        .object({ isActive: z.boolean().nullish(), timeEnforcementEnds: z.number().nullish() })
        .nullish(),
      messageCapping: z
        .object({ cappingStatus: z.string().nullish(), cycleEnd: z.number().nullish() })
        .nullish(),
    })
    .nullish(),
});

/** Penolakan terakhir yang dilihat sendiri, sebelum gateway melaporkannya di status sesi. */
let restrictedUntil = 0;

function restriction(me: z.infer<typeof sessionSchema>["me"]): GatewayStatus["restriction"] {
  const ends = (seconds: number | null | undefined) => (seconds ? new Date(seconds * 1000) : null);
  const lock = me?.reachoutTimelock;
  if (lock?.isActive) {
    const until = ends(lock.timeEnforcementEnds);
    if (!until || until.getTime() > Date.now()) return { until };
  }
  if (me?.messageCapping?.cappingStatus === "CAPPED")
    return { until: ends(me.messageCapping.cycleEnd) };
  return restrictedUntil > Date.now() ? { until: null } : null;
}

function phoneOf(me: z.infer<typeof sessionSchema>["me"]) {
  // `id` bisa berupa @lid (bukan nomor HP); nomornya ada di jid "62812…:12@s.whatsapp.net".
  const source = [me?.jid, me?.id].find((value) => /@(s\.whatsapp\.net|c\.us)$/.test(value ?? ""));
  const digits = source?.match(/^\d+/)?.[0];
  return digits ? normalizePhone(digits) : null;
}

async function session() {
  try {
    return sessionSchema.parse(await call(`/api/sessions/${SESSION}`));
  } catch (error) {
    if (error instanceof GatewayError && error.status === 404) return null;
    throw error;
  }
}

export async function gatewayStatus(): Promise<GatewayStatus> {
  try {
    const found = await session();
    const state = found ? (STATES[found.status] ?? "FAILED") : "DISCONNECTED";
    const connected = state === "CONNECTED";
    return {
      state,
      phone: connected ? phoneOf(found?.me) : null,
      name: connected ? (found?.me?.pushName ?? null) : null,
      restriction: connected ? restriction(found?.me) : null,
    };
  } catch (error) {
    console.error(`whatsapp: ${error instanceof Error ? error.message : "status gagal dibaca"}`);
    return { state: "UNREACHABLE", phone: null, name: null, restriction: null };
  }
}

/** Isi chat, grup, dan kontak akun tidak disimpan gateway; aplikasi ini hanya mengirim. */
const SESSION_CONFIG = {
  ignore: { status: true, groups: true, channels: true, broadcast: true },
  gows: {
    storage: { messages: false, chats: false, groups: false, labels: false, contacts: false },
  },
};

/** Menyalakan sesi sampai QR siap. Sesi yang macet dimulai ulang. */
export async function connectGateway() {
  const found = await session();
  if (!found)
    await call("/api/sessions", "POST", { name: SESSION, start: true, config: SESSION_CONFIG });
  else if (found.status === "STOPPED") await call(`/api/sessions/${SESSION}/start`, "POST", {});
  else if (found.status === "FAILED") await call(`/api/sessions/${SESSION}/restart`, "POST", {});
}

/** Mengeluarkan nomor yang sedang login, jadi nomor lain bisa dipasang. */
export async function disconnectGateway() {
  restrictedUntil = 0;
  if (await session()) await call(`/api/sessions/${SESSION}/logout`, "POST", {});
}

/** Gambar QR sebagai data URL, atau null bila gateway belum (atau tidak lagi) menunggu scan. */
export async function gatewayQr() {
  try {
    const { mimetype, data } = z
      .object({ mimetype: z.literal("image/png"), data: z.base64() })
      .parse(await call(`/api/${SESSION}/auth/qr?format=image`));
    return `data:${mimetype};base64,${data}`;
  } catch (error) {
    if (error instanceof GatewayError && error.kind === "REJECTED") return null;
    throw error;
  }
}

/** Nomor penerima dicek dulu; alamat chat dari gateway yang dipakai, bukan tebakan dari nomornya. */
export async function sendWhatsapp(phone: string, text: string) {
  const international = phone.startsWith("0") ? `62${phone.slice(1)}` : phone;
  const params = new URLSearchParams({ phone: international, session: SESSION });
  let chatId: string | null | undefined;
  try {
    const found = z
      .object({ numberExists: z.boolean(), chatId: z.string().nullish() })
      .parse(await call(`/api/contacts/check-exists?${params}`));
    if (!found.numberExists)
      throw new GatewayError("UNKNOWN_NUMBER", "nomor tidak terdaftar di WhatsApp");
    chatId = found.chatId;
  } catch (error) {
    // Sampai di sini belum ada pesan yang dikirim, jadi timeout pun aman dicoba lagi.
    if (error instanceof GatewayError && error.kind === "UNCERTAIN")
      throw new GatewayError("OFFLINE", error.message);
    throw error;
  }
  await call("/api/sendText", "POST", {
    session: SESSION,
    chatId: chatId ?? `${international}@c.us`,
    text,
    linkPreview: false,
  });
}
