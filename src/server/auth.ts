import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { db } from "./db";
import { loginSchema } from "@/lib/validation";
import { verifyPassword } from "@/lib/password";
import { DomainError, type Actor } from "@/lib/rules";
import { rateLimit } from "./rate-limit";

export const { handlers, auth } = NextAuth({
  secret: process.env.AUTH_SECRET,
  trustHost: !!process.env.AUTH_URL,
  session: { strategy: "jwt", maxAge: 8 * 3600 },
  pages: { signIn: "/masuk" },
  providers: [
    Credentials({
      name: "Email dan kata sandi",
      credentials: { email: { type: "email" }, password: { type: "password" } },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;
        await rateLimit(`login:${parsed.data.email}`, 10);
        const user = await db.user.findUnique({ where: { email: parsed.data.email } });
        const valid = await verifyPassword(
          parsed.data.password,
          user?.passwordHash ?? "scrypt:00000000000000000000000000000000:" + "0".repeat(128),
        );
        if (!user?.active || !valid) return null;
        return { id: user.id, name: user.name, email: user.email };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) token.sub = user.id;
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },
});

export async function actor(): Promise<Actor | null> {
  const session = await auth();
  if (!session?.user.id) return null;
  const user = await db.user.findUnique({
    where: { id: session.user.id },
    include: { customer: true, staff: true },
  });
  if (!user?.active) return null;
  return { id: user.id, role: user.role, customerId: user.customer?.id, staffId: user.staff?.id };
}
export async function requireActor() {
  const user = await actor();
  if (!user) throw new DomainError("Silakan masuk terlebih dahulu.", 401);
  return user;
}
