import { createHash, randomBytes } from "node:crypto";
import type { Request, Response } from "express";
import { db } from "./db.js";
import { DomainError } from "./lib/rules.js";
import { demoData } from "./lib/environment.js";
import { verifyPassword } from "./lib/password.js";
import { rateLimit } from "./rate-limit.js";
import type { z } from "zod";
import type { loginSchema } from "./lib/validation.js";

const cookieName = "shafwah.pos-session";
const sessionSeconds = 8 * 3600;
const dummyHash = "$2b$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW";
function tokenHash(request: Request) {
  const cookie = request.headers.cookie
    ?.split(";")
    .map((v) => v.trim())
    .find((v) => v.startsWith(`${cookieName}=`));
  const token = cookie?.slice(cookieName.length + 1);
  return token && /^[A-Za-z0-9_-]{43}$/.test(token)
    ? createHash("sha256").update(token).digest("hex")
    : null;
}
const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
});
export const adminSelect = {
  id: true,
  name: true,
  username: true,
  phoneNumber: true,
  isOwner: true,
} as const;
export async function actor(request: Request) {
  const hash = tokenHash(request);
  if (!hash) return null;
  const session = await db.posSession.findUnique({
    where: { tokenHash: hash },
    include: { admin: true },
  });
  if (!session || session.expiresAt <= new Date() || !session.admin.active) return null;
  return { id: session.adminId, role: "OWNER" as const, isOwner: session.admin.isOwner };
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
  // Per IP: percobaan dari orang lain di internet tidak boleh mengunci login kasir.
  await rateLimit(`pos-login:${request.ip ?? "unknown"}`, 10);
  const matches = await db.admin.findMany({ where: { username: data.username }, take: 2 });
  const user = matches.length === 1 ? matches[0] : null;
  const valid = await verifyPassword(data.password, user?.password ?? dummyHash);
  if (!user || !valid || !user.active)
    throw new DomainError("Username atau kata sandi tidak sesuai.", 401);
  const token = randomBytes(32).toString("base64url");
  const oldHash = tokenHash(request);
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM admin WHERE id = ${user.id} FOR SHARE`;
    const current = await tx.admin.findUnique({ where: { id: user.id } });
    if (current?.password !== user.password || !current.active)
      throw new DomainError("Username atau kata sandi tidak sesuai.", 401);
    await tx.posSession.deleteMany({
      where: {
        OR: [{ expiresAt: { lte: new Date() } }, ...(oldHash ? [{ tokenHash: oldHash }] : [])],
      },
    });
    await tx.posSession.create({
      data: {
        tokenHash: createHash("sha256").update(token).digest("hex"),
        adminId: user.id,
        expiresAt: new Date(Date.now() + sessionSeconds * 1000),
      },
    });
  });
  response.cookie(cookieName, token, { ...cookieOptions(), maxAge: sessionSeconds * 1000 });
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    isOwner: user.isOwner,
    role: "OWNER",
    demoData: demoData(),
  };
}
export async function logout(request: Request, response: Response) {
  const hash = tokenHash(request);
  if (hash) await db.posSession.deleteMany({ where: { tokenHash: hash } });
  response.clearCookie(cookieName, cookieOptions());
  return { message: "Anda sudah keluar." };
}
