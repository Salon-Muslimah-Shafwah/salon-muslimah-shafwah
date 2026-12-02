import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { CircleAlert, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { Wordmark } from "@/components/brand";
import { FullPageLoader } from "@/components/full-page-loader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/lib/errors";
import { useSession } from "./session";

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
      setError("Isi nama pengguna dan kata sandi.");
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
    <div className="flex min-h-dvh flex-col bg-background md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {/* Pita hijau polos: strip atas di HP, kolom kiri di desktop. */}
      <aside className="bg-primary px-5 py-5 text-primary-foreground md:flex md:flex-col md:justify-between md:px-12 md:py-12 lg:px-16">
        <Wordmark inverse className="md:hidden" />
        <Wordmark inverse size="lg" className="hidden md:flex" />
        <div className="hidden md:block">
          <p className="max-w-sm text-3xl leading-snug font-semibold tracking-tight lg:text-4xl">
            Kasir dan laporan Salon Muslimah Shafwah, Bojonggede.
          </p>
          <p className="mt-4 text-sm text-primary-foreground/85">Khusus wanita, sejak 2009.</p>
        </div>
      </aside>

      <main className="flex flex-1 flex-col justify-between px-5 py-8 md:px-12 md:py-12">
        <div className="w-full max-w-sm md:mx-auto md:my-auto md:max-w-md md:rounded-xl md:border md:bg-card md:p-8 md:shadow-card">
          <h2 className="text-2xl font-bold tracking-tight">Masuk</h2>
          <p className="mt-2 text-muted-foreground">Pakai akun admin salon untuk membuka kasir.</p>

          <form className="mt-8 space-y-5" onSubmit={submit} noValidate>
            <div className="space-y-2">
              <Label htmlFor="username">Nama pengguna</Label>
              <Input
                id="username"
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                autoFocus
                className="h-12 md:h-12"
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
                  className="h-12 pr-12 md:h-12"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? "login-error" : undefined}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute top-0.5 right-0.5 text-muted-foreground"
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
          <p className="mt-5 text-sm text-muted-foreground">
            Lupa kata sandi? Hubungi Owner salon.
          </p>
        </div>
        <p className="mt-10 w-full max-w-sm text-xs text-muted-foreground md:mx-auto md:max-w-md">
          © 2026 Salon Muslimah Shafwah · Prototipe Capstone Asah
        </p>
      </main>
    </div>
  );
}
