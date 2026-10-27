import { createHash, randomBytes } from "node:crypto";
import type { Request, Response } from "express";
import { db } from "./db.js";
import { DomainError } from "./lib/rules.js";
import { verifyPassword } from "./lib/password.js";
import { rateLimit } from "./rate-limit.js";
import type { z } from "zod";
import type { loginSchema } from "./lib/validation.js";

const cookieName = "shafwah.session";
const sessionSeconds = 8 * 3600;

function tokenHash(request: Request) {
  const cookie = request.headers.cookie
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`));
  const token = cookie?.slice(cookieName.length + 1);
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  return createHash("sha256").update(token).digest("hex");
}

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
});

export async function actor(request: Request) {
  const hash = tokenHash(request);
  if (!hash) return null;
  const session = await db.authSession.findUnique({
    where: { tokenHash: hash },
    include: { user: { include: { customer: true, staff: true } } },
  });
  if (
    !session ||
    session.expiresAt <= new Date() ||
    !session.user.active ||
    session.user.customer?.active === false
  )
    return null;
  const user = session.user;
  return { id: user.id, role: user.role, customerId: user.customer?.id, staffId: user.staff?.id };
}

export async function requireActor(request: Request) {
  const user = await actor(request);
  if (!user) throw new DomainError("Silakan masuk terlebih dahulu.", 401);
  return user;
}

export async function login(
  request: Request,
  response: Response,
  data: z.infer<typeof loginSchema>,
) {
  await rateLimit(`login:${data.email}`, 10);
  const user = await db.user.findUnique({
    where: { email: data.email },
    include: { customer: { select: { active: true } } },
  });
  const valid = await verifyPassword(
    data.password,
    user?.passwordHash ?? `scrypt:${"0".repeat(32)}:${"0".repeat(128)}`,
  );
  if (!user?.active || user.customer?.active === false || !valid)
    throw new DomainError("Email atau kata sandi tidak sesuai.", 401);
  const token = randomBytes(32).toString("base64url");
  const oldHash = tokenHash(request);
  await db.$transaction(async (tx) => {
    await tx.authSession.deleteMany({
      where: {
        OR: [{ expiresAt: { lte: new Date() } }, ...(oldHash ? [{ tokenHash: oldHash }] : [])],
      },
    });
    await tx.authSession.create({
      data: {
        tokenHash: createHash("sha256").update(token).digest("hex"),
        userId: user.id,
        expiresAt: new Date(Date.now() + sessionSeconds * 1000),
      },
    });
  });
  response.cookie(cookieName, token, { ...cookieOptions(), maxAge: sessionSeconds * 1000 });
  return { id: user.id, name: user.name, role: user.role };
}

export async function logout(request: Request, response: Response) {
  const hash = tokenHash(request);
  if (hash) await db.authSession.deleteMany({ where: { tokenHash: hash } });
  response.clearCookie(cookieName, cookieOptions());
  return { message: "Anda sudah keluar." };
}
