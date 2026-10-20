import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { ZodError, type ZodType } from "zod";
import { DomainError } from "@/lib/rules";
export type ResourceContext = { params: Promise<{ id: string }> };

export async function input<T>(request: NextRequest, schema: ZodType<T>): Promise<T> {
  const origin = request.headers.get("origin");
  const expected = new URL(process.env.AUTH_URL ?? "http://localhost:3000").origin;
  if (!origin || origin !== expected)
    throw new DomainError("Asal permintaan tidak diizinkan.", 403);
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    throw new DomainError("Kirim data dalam format JSON.", 415);
  if (!request.body) throw new DomainError("Isi permintaan tidak boleh kosong.");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 20000) {
      await reader.cancel();
      throw new DomainError("Data terlalu besar.", 413);
    }
    chunks.push(value);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new DomainError("Format JSON tidak valid.");
  }
  return schema.parse(body);
}

export async function response(work: () => Promise<unknown>) {
  try {
    return NextResponse.json(await work(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ZodError)
      return NextResponse.json(
        { message: error.issues[0]?.message ?? "Data tidak valid." },
        { status: 422 },
      );
    if (error instanceof DomainError)
      return NextResponse.json({ message: error.message }, { status: error.status });
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (["P2002", "P2004", "P2010", "P2034"].includes(error.code))
        return NextResponse.json(
          { message: "Data berbenturan atau sudah diproses. Muat ulang dan coba lagi." },
          { status: 409 },
        );
      if (error.code === "P2025")
        return NextResponse.json({ message: "Data tidak ditemukan." }, { status: 404 });
    }
    console.error("Permintaan gagal:", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json(
      { message: "Permintaan gagal diproses. Silakan coba lagi." },
      { status: 500 },
    );
  }
}
