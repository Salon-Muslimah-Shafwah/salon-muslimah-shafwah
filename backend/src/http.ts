import express, {
  type Request,
  type Response,
  type NextFunction,
  type ErrorRequestHandler,
} from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { DomainError } from "./lib/rules.js";
import { idSchema } from "./lib/validation.js";

export function input<T>(request: Request, schema: z.ZodType<T>) {
  return schema.parse(request.body);
}

export function resourceId(request: Request) {
  return BigInt(idSchema.parse(request.params.id));
}

export function query(request: Request, key: string) {
  const value = request.query[key];
  return value === undefined ? undefined : z.string().max(100).parse(value);
}

export function route(work: (request: Request, response: Response) => unknown | Promise<unknown>) {
  return async (request: Request, response: Response, next: NextFunction) => {
    try {
      const data = await work(request, response);
      if (!response.headersSent) response.json(data);
    } catch (error) {
      next(error);
    }
  };
}

/**
 * PostgreSQL menolak karakter NUL dan separuh pasangan surrogate (sisa emoji yang terpotong).
 * Dibersihkan di sini supaya teks hasil salin-tempel tidak berakhir sebagai galat 500.
 */
export function cleanText(value: string) {
  return value.replaceAll("\u0000", "").replace(/\p{Surrogate}/gu, "\ufffd");
}

export function security(
  origin: string,
  apiOrigin = "http://localhost:8080",
  localAdminOrigin?: string,
) {
  const allowed = new Set([origin, apiOrigin]);
  if (localAdminOrigin) allowed.add(localAdminOrigin);
  return (request: Request, response: Response, next: NextFunction) => {
    response.set({
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "same-origin",
    });
    response.vary("Origin");
    const requestOrigin = request.headers.origin;
    if (requestOrigin && allowed.has(requestOrigin)) {
      response.set({
        "Access-Control-Allow-Origin": requestOrigin,
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      });
    }
    if (request.method === "OPTIONS") {
      if (!requestOrigin || !allowed.has(requestOrigin))
        return next(new DomainError("Asal permintaan tidak diizinkan.", 403));
      response.sendStatus(204);
      return;
    }
    if (!["GET", "HEAD"].includes(request.method)) {
      if (!requestOrigin || !allowed.has(requestOrigin))
        return next(new DomainError("Asal permintaan tidak diizinkan.", 403));
      if (!request.is("application/json"))
        return next(new DomainError("Kirim data dalam format JSON.", 415));
    }
    next();
  };
}

export const jsonBody = express.json({
  limit: 20000,
  strict: true,
  reviver: (_key, value: unknown) => (typeof value === "string" ? cleanText(value) : value),
});

/** Galat tak terduga dicatat tanpa pesan aslinya, karena pesan Prisma bisa memuat data pelanggan. */
function logFailure(request: Request, error: unknown) {
  const name = error instanceof Error ? error.name : "UnknownError";
  const code =
    error && typeof error === "object" && "code" in error ? ` ${String(error.code)}` : "";
  const trace =
    (error instanceof Error ? error.stack : undefined)
      ?.split("\n")
      .filter((line) => /^\s+at /.test(line) && !line.includes("node_modules"))
      .slice(0, 3)
      .map((line) => line.trim())
      .join(" < ") ?? "";
  console.error(`Permintaan gagal: ${request.method} ${request.path} ${name}${code} ${trace}`);
}

export const errors: ErrorRequestHandler = (error: unknown, request, response, _next) => {
  let status = 500;
  let message = "Permintaan gagal diproses. Silakan coba lagi.";
  let data: Record<string, unknown> = {};
  if (error instanceof z.ZodError) {
    status = 422;
    message = error.issues[0]?.message ?? "Data tidak valid.";
  } else if (error instanceof DomainError) {
    status = error.status;
    message = error.message;
    data = error.data;
  } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (["P2002", "P2003", "P2004", "P2010", "P2034"].includes(error.code)) {
      status = 409;
      message = "Data berbenturan atau sudah diproses. Muat ulang dan coba lagi.";
    } else if (error.code === "P2025") {
      status = 404;
      message = "Data tidak ditemukan.";
    }
  } else if (error && typeof error === "object" && "type" in error) {
    if (error.type === "entity.too.large") {
      status = 413;
      message = "Data terlalu besar.";
    }
    if (error.type === "entity.parse.failed") {
      status = 400;
      message = "Format JSON tidak valid.";
    }
  }
  // P2010 = query mentah gagal: hampir selalu bug, bukan data yang berbenturan.
  const rawQuery = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2010";
  if (status === 500 || rawQuery) logFailure(request, error);
  response.status(status).json({ message, ...data });
};
