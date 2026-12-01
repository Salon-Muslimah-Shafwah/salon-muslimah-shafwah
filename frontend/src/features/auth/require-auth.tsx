import { Navigate, Outlet, useLocation } from "react-router";
import { Button } from "@/components/ui/button";
import { FullPageLoader } from "@/components/full-page-loader";
import { useSession } from "./session";

export function RequireAuth() {
  const { state, reload } = useSession();
  const location = useLocation();

  if (state.status === "loading") return <FullPageLoader />;
  if (state.status === "error")
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="max-w-sm text-muted-foreground">{state.message}</p>
        <Button onClick={reload}>Coba lagi</Button>
      </div>
    );
  if (state.status === "anonymous")
    return <Navigate to="/masuk" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}
