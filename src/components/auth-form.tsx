"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Form } from "./form";
import { registerSchema, loginSchema } from "@/lib/validation";
import { login } from "@/features/auth/api";
import { createAccount } from "@/features/account/api";
export function AuthForm({ register = false }: { register?: boolean }) {
  const router = useRouter();
  return (
    <div className="auth-card">
      <h1>{register ? "Daftar akun Shafwah" : "Selamat datang kembali"}</h1>
      <p>
        {register
          ? "Simpan jadwal perawatan dan pantau poin Anda."
          : "Masuk untuk mengatur jadwal perawatan Anda."}
      </p>
      {register ? (
        <Form
          schema={registerSchema}
          fields={[
            { name: "name", label: "Nama lengkap" },
            { name: "phone", label: "Nomor WhatsApp", type: "tel" },
            { name: "email", label: "Email", type: "email" },
            { name: "password", label: "Kata sandi (minimal 12 karakter)", type: "password" },
          ]}
          label="Buat akun"
          submit={async (data) => {
            await createAccount(data);
            router.push("/masuk?terdaftar=1");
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
            window.location.assign("/akun");
          }}
        />
      )}
      <p>
        {register ? "Sudah memiliki akun?" : "Belum memiliki akun?"}{" "}
        <Link href={register ? "/masuk" : "/daftar"}>{register ? "Masuk" : "Daftar"}</Link>
      </p>
      <p className="muted small">
        Dengan menggunakan akun, Anda menyetujui <Link href="/privasi">kebijakan privasi</Link> dan{" "}
        <Link href="/ketentuan">ketentuan reservasi</Link>.
      </p>
    </div>
  );
}
