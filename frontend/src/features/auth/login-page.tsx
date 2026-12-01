import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { CircleAlert, Eye, EyeOff, LoaderCircle, ReceiptText, Scissors, Users } from "lucide-react";
import { Wordmark } from "@/components/brand";
import { FullPageLoader } from "@/components/full-page-loader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/lib/errors";
import { useSession } from "./session";

const highlights = [
  { icon: ReceiptText, text: "Transaksi kasir di bawah 1 menit" },
  { icon: Scissors, text: "Stylist dicatat per layanan" },
  { icon: Users, text: "Riwayat kunjungan member tersimpan" },
];

export function LoginPage() {
  const { state, login } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const from = (location.state as { from?: string } | null)?.from ?? "/kasir";

  if (state.status === "loading") return <FullPageLoader />;
  if (state.status === "authenticated") return <Navigate to={from} replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!username.trim() || !password) {
      setError("Isi username dan kata sandi.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await login(username.trim(), password);
      navigate(from, { replace: true });
    } catch (caught) {
      setError(errorMessage(caught, "Gagal masuk. Silakan coba lagi."));
      setPending(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background md:flex-row">
      {/* Panel brand: header kecil di HP, setengah layar di desktop. */}
      <aside className="relative overflow-hidden bg-linear-to-br from-primary-soft to-brand-pink-soft px-6 py-6 md:flex md:w-1/2 md:flex-col md:justify-center md:px-12 lg:px-20">
        <div
          aria-hidden
          className="absolute -top-16 -right-16 size-56 rounded-full border-[28px] border-brand-pink/15"
        />
        <div
          aria-hidden
          className="absolute -bottom-20 -left-10 hidden size-72 rounded-full border-[36px] border-primary/10 md:block"
        />
        <div className="relative">
          <Wordmark />
          <p className="mt-3 text-sm text-muted-foreground md:mt-4">
            Salon Muslimah · Bojonggede · sejak 2009
          </p>
          <h1 className="mt-6 hidden max-w-md text-3xl leading-tight font-bold text-foreground md:block">
            Kasir cepat, stylist tercatat, bisnis terpantau.
          </h1>
          <ul className="mt-8 hidden space-y-4 md:block">
            {highlights.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-foreground">
                <span className="flex size-9 items-center justify-center rounded-lg bg-card text-primary shadow-xs">
                  <Icon className="size-4.5" aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <main className="flex flex-1 flex-col justify-between px-4 py-8 md:items-center md:justify-center md:px-8">
        <div className="w-full md:max-w-100">
          <div className="rounded-xl border bg-card p-6 shadow-xs md:p-8">
            <h2 className="text-xl font-semibold md:text-2xl">Masuk ke Shafwah POS</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Gunakan akun admin salon untuk membuka kasir.
            </p>

            <form className="mt-6 space-y-4" onSubmit={submit} noValidate>
              <div className="space-y-2">
                <Label htmlFor="username">Username</Label>
                <Input
                  id="username"
                  name="username"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoFocus
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  aria-invalid={error ? true : undefined}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Kata sandi</Label>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    className="pr-12"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? "login-error" : undefined}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute top-0 right-0 text-muted-foreground"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? <EyeOff /> : <Eye />}
                  </Button>
                </div>
              </div>

              {error && (
                <p
                  id="login-error"
                  role="alert"
                  className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
                >
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {error}
                </p>
              )}

              <Button type="submit" className="h-12 w-full text-base md:h-12" disabled={pending}>
                {pending ? (
                  <>
                    <LoaderCircle className="animate-spin" aria-hidden />
                    Memproses…
                  </>
                ) : (
                  "Masuk"
                )}
              </Button>
            </form>
            <p className="mt-5 text-center text-sm text-muted-foreground">
              Lupa kata sandi? Hubungi Owner salon.
            </p>
          </div>
        </div>
        <p className="mt-8 text-center text-xs text-muted-foreground">
          © 2026 Salon Muslimah Shafwah · Prototipe Capstone Asah
        </p>
      </main>
    </div>
  );
}
