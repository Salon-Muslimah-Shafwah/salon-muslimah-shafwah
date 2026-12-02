import { useState } from "react";
import { NavLink } from "react-router";
import { Ellipsis, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useAdmin, useSession } from "@/features/auth/session";
import { cn } from "@/lib/utils";
import { BOTTOM_NAV_LIMIT, navItems } from "./nav";

const itemClass =
  "relative flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground transition-colors duration-150 active:bg-muted/60";

/** Navigasi bawah untuk HP (< md). */
export function BottomNav() {
  const admin = useAdmin();
  const { logout } = useSession();
  const [moreOpen, setMoreOpen] = useState(false);
  const primary = navItems.slice(0, BOTTOM_NAV_LIMIT);
  const rest = navItems.slice(BOTTOM_NAV_LIMIT);

  return (
    <nav aria-label="Menu utama" className="flex border-t bg-card pb-safe md:hidden print:hidden">
      {primary.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) => cn(itemClass, isActive && "text-primary")}
        >
          {({ isActive }) => (
            <>
              <span
                aria-hidden
                className={cn(
                  "absolute inset-x-5 top-0 h-0.5 rounded-b bg-primary opacity-0",
                  isActive && "opacity-100",
                )}
              />
              <Icon className="size-5" aria-hidden />
              {label}
            </>
          )}
        </NavLink>
      ))}
      <button type="button" className={itemClass} onClick={() => setMoreOpen(true)}>
        <Ellipsis className="size-5" aria-hidden />
        Lainnya
      </button>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-lg pb-safe">
          <SheetHeader>
            <SheetTitle>Lainnya</SheetTitle>
            <SheetDescription className="sr-only">Menu tambahan dan akun</SheetDescription>
          </SheetHeader>
          <div className="space-y-1 px-4 pb-4">
            {rest.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMoreOpen(false)}
                className="flex min-h-12 items-center gap-3 rounded-md px-3 hover:bg-muted"
              >
                <Icon className="size-5 text-muted-foreground" aria-hidden />
                {label}
              </NavLink>
            ))}
            <div className="flex items-center gap-3 border-t px-3 pt-4">
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate font-medium">{admin.name}</span>
                <span className="block text-xs text-muted-foreground">Admin</span>
              </span>
            </div>
            <Button
              variant="outline"
              className="mt-2 w-full"
              onClick={() => {
                setMoreOpen(false);
                void logout();
              }}
            >
              <LogOut />
              Keluar
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </nav>
  );
}
