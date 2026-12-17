import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";
import { LeafShape, Wordmark } from "@/components/brand";
import { FullPageLoader } from "@/components/full-page-loader";
import { PasswordInput } from "@/components/password-input";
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
    <div className="relative isolate flex min-h-dvh flex-col items-center overflow-hidden bg-primary px-5 py-10 md:justify-center">
      <LeafShape className="right-[-14rem] bottom-[-16rem] -z-10 size-[46rem] text-primary-deep/50 md:right-[-6rem]" />
      <Link to="/" aria-label="Beranda Salon Muslimah Shafwah" className="rounded-lg">
        <Wordmark inverse size="lg" />
      </Link>
      <main className="mt-8 w-full max-w-md">
        <div className="rounded-3xl bg-card p-6 sm:p-9">
          <h1 className="text-3xl leading-tight font-bold">Masuk kasir</h1>
          <p className="mt-2 text-muted-foreground">Pakai akun admin salon.</p>

          {state.status === "anonymous" && state.notice && (
            <p
              role="status"
              className="mt-5 flex items-start gap-2 rounded-lg bg-success/10 px-3 py-2.5 text-sm text-success"
            >
              <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
              {state.notice}
            </p>
          )}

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
              <PasswordInput
                id="password"
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "login-error" : undefined}
              />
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
        <p className="mt-6 text-center text-sm text-on-primary">
          Mau reservasi?{" "}
          <Link
            to="/janji-temu"
            className="inline-flex min-h-11 items-center font-semibold text-primary-foreground underline underline-offset-4"
          >
            Buat janji temu di sini
          </Link>
        </p>
      </main>
    </div>
  );
}
