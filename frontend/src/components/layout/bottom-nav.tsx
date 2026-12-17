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
import { UserAvatar } from "@/components/user-avatar";
import { useAdmin, useSession } from "@/features/auth/session";
import { cn } from "@/lib/utils";
import { BOTTOM_NAV_PATHS, type NavItem } from "./nav";

const itemClass =
  "flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground transition-colors duration-150 active:bg-muted/60";

const iconPill =
  "flex h-7 w-12 items-center justify-center rounded-md transition-colors duration-150";

/** Navigasi bawah untuk HP (< md). */
export function BottomNav({ items }: { items: NavItem[] }) {
  const admin = useAdmin();
  const { logout } = useSession();
  const [moreOpen, setMoreOpen] = useState(false);
  const primary = items.filter((item) => BOTTOM_NAV_PATHS.includes(item.to));
  const rest = items.filter((item) => !BOTTOM_NAV_PATHS.includes(item.to));

  return (
    <nav
      aria-label="Menu utama"
      className="flex border-t bg-background pb-safe md:hidden print:hidden"
    >
      {primary.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) => cn(itemClass, isActive && "text-foreground")}
        >
          {({ isActive }) => (
            <>
              <span aria-hidden className={cn(iconPill, isActive && "bg-accent")}>
                <Icon className="size-5" />
              </span>
              {label}
            </>
          )}
        </NavLink>
      ))}
      <button type="button" className={itemClass} onClick={() => setMoreOpen(true)}>
        <span aria-hidden className={iconPill}>
          <Ellipsis className="size-5" />
        </span>
        Lainnya
      </button>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-xl pb-safe">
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
                className="flex min-h-12 items-center gap-3 rounded-md px-3 text-sm hover:bg-accent"
              >
                <Icon className="size-5 text-muted-foreground" aria-hidden />
                {label}
              </NavLink>
            ))}
            <div className="flex items-center gap-3 border-t px-3 pt-4">
              <UserAvatar name={admin.name} />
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
