import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";
import { Wordmark } from "@/components/brand";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-muted p-6 md:p-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <Link to="/" aria-label="Beranda Salon Muslimah Shafwah" className="self-center rounded-lg">
          <Wordmark />
        </Link>
        <main>
          <Card>
            <CardHeader>
              <CardTitle className="text-xl">Masuk kasir</CardTitle>
              <CardDescription>Pakai akun admin salon.</CardDescription>
            </CardHeader>
            <CardContent>
              {state.status === "anonymous" && state.notice && (
                <Alert role="status" className="mb-6 [&>svg]:text-success">
                  <CircleCheck aria-hidden />
                  <AlertDescription className="text-foreground">{state.notice}</AlertDescription>
                </Alert>
              )}

              <form className="grid gap-6" onSubmit={submit} noValidate>
                <div className="grid gap-2">
                  <Label htmlFor="username">Nama pengguna</Label>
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
                <div className="grid gap-2">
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
                  <Alert variant="destructive" id="login-error" role="alert">
                    <CircleAlert aria-hidden />
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}

                <Button type="submit" className="w-full" disabled={pending}>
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
              <p className="mt-4 text-center text-sm text-muted-foreground">
                Lupa kata sandi? Hubungi Owner salon.
              </p>
            </CardContent>
          </Card>
        </main>
        <p className="text-center text-sm text-muted-foreground">
          Mau reservasi?{" "}
          <Link
            to="/janji-temu"
            className="inline-flex min-h-11 items-center font-medium text-foreground underline underline-offset-4"
          >
            Buat janji temu di sini
          </Link>
        </p>
      </div>
    </div>
  );
}
