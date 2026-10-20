"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Form } from "./form";
import { registerSchema, loginSchema } from "@/lib/validation";
import { login } from "@/features/auth/api";
import { createAccount } from "@/features/account/api";
import { safeReturnTo } from "@/lib/navigation";
export function AuthForm({
  register = false,
  returnTo,
  registered = false,
}: {
  register?: boolean;
  returnTo?: string;
  registered?: boolean;
}) {
  const router = useRouter();
  const destination = safeReturnTo(returnTo);
  const continuation = `lanjut=${encodeURIComponent(destination)}`;
  return (
    <div className="auth-card">
      <p className="overline">Akun Shafwah</p>
      <h1>{register ? "Daftar akun Shafwah" : "Selamat datang kembali"}</h1>
      <p>
        {register
          ? "Simpan jadwal perawatan dan pantau poin Anda."
          : "Masuk untuk mengatur jadwal perawatan Anda."}
      </p>
      {registered && (
        <p className="form-success" role="status">
          Akun Anda sudah dibuat. Silakan masuk untuk melanjutkan.
        </p>
      )}
      {destination.startsWith("/reservasi") && (
        <p className="auth-context">
          Masuk untuk melanjutkan reservasi. Pilihan perawatan Anda akan tetap dibawa.
        </p>
      )}
      {register ? (
        <Form
          schema={registerSchema}
          fields={[
            { name: "name", label: "Nama lengkap", autoComplete: "name" },
            { name: "phone", label: "Nomor WhatsApp", type: "tel", autoComplete: "tel" },
            { name: "email", label: "Email", type: "email" },
            {
              name: "password",
              label: "Kata sandi (minimal 12 karakter)",
              type: "password",
              autoComplete: "new-password",
            },
          ]}
          label="Buat akun"
          submit={async (data) => {
            await createAccount(data);
            router.push(`/masuk?terdaftar=1&${continuation}`);
          }}
        />
      ) : (
        <Form
          schema={loginSchema}
          fields={[
            { name: "email", label: "Email", type: "email" },
            { name: "password", label: "Kata sandi", type: "password" },
          ]}
          label="Masuk"
          submit={async (data) => {
            await login(data.email, data.password);
            window.location.assign(destination);
          }}
        />
      )}
      <p>
        {register ? "Sudah memiliki akun?" : "Belum memiliki akun?"}{" "}
        <Link href={`${register ? "/masuk" : "/daftar"}?${continuation}`}>
          {register ? "Masuk" : "Daftar"}
        </Link>
      </p>
      <p className="muted small">
        Dengan menggunakan akun, Anda menyetujui <Link href="/privasi">kebijakan privasi</Link> dan{" "}
        <Link href="/ketentuan">ketentuan reservasi</Link>.
      </p>
    </div>
  );
}
