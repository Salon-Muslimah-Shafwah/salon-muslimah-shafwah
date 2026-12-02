import { NavLink } from "react-router";
import { CircleUserRound, LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { BrandMark, Wordmark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { useAdmin, useSession } from "@/features/auth/session";
import { useStoredBoolean } from "@/hooks/use-stored-state";
import { cn } from "@/lib/utils";
import { navItems } from "./nav";

/**
 * md: rail ikon 88px (label 13px). lg+: sidebar 240px yang bisa diciutkan ke rail
 * (default diciutkan supaya layar Kasir lega, sesuai RESPONSIVE.md).
 */
export function Sidebar() {
  const admin = useAdmin();
  const { logout } = useSession();
  const [collapsed, setCollapsed] = useStoredBoolean("shafwah.sidebar-collapsed", true);
  const expanded = !collapsed;

  return (
    <aside
      className={cn(
        "hidden w-[88px] shrink-0 flex-col border-r bg-card md:flex print:hidden",
        expanded && "lg:w-60",
      )}
    >
      <div
        className={cn(
          "flex h-14 shrink-0 items-center justify-center border-b",
          expanded && "lg:justify-start lg:px-5",
        )}
      >
        <BrandMark className={cn(expanded && "lg:hidden")} />
        <Wordmark className={cn("hidden", expanded && "lg:flex")} />
      </div>

      <nav aria-label="Menu utama" className="flex-1 space-y-1 overflow-y-auto py-3">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                "relative flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-xs font-medium text-muted-foreground transition-colors duration-150 hover:bg-muted/60 hover:text-foreground",
                "before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-r before:bg-primary before:opacity-0 before:transition-opacity",
                expanded && "lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:px-5 lg:text-sm",
                isActive && "text-primary before:opacity-100 hover:text-primary",
              )
            }
          >
            <Icon className="size-5" aria-hidden />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="space-y-1 border-t p-2.5">
        <div
          className={cn(
            "flex justify-center py-1.5 text-muted-foreground",
            expanded && "lg:justify-start lg:px-2.5",
          )}
          title={admin.name}
        >
          <CircleUserRound className={cn("size-5", expanded && "lg:hidden")} aria-hidden />
          <span className={cn("hidden min-w-0 leading-tight", expanded && "lg:block")}>
            <span className="block truncate text-sm font-medium text-foreground">{admin.name}</span>
            <span className="block text-xs">Admin</span>
          </span>
          <span className="sr-only">Masuk sebagai {admin.name}</span>
        </div>
        <Button
          variant="ghost"
          className={cn("w-full text-muted-foreground", expanded && "lg:justify-start")}
          onClick={() => void logout()}
          aria-label="Keluar"
          title="Keluar"
        >
          <LogOut />
          <span className={cn("hidden", expanded && "lg:inline")}>Keluar</span>
        </Button>
        <Button
          variant="ghost"
          className={cn(
            "hidden w-full text-muted-foreground lg:flex",
            expanded && "lg:justify-start",
          )}
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? "Lebarkan menu" : "Ciutkan menu"}
          title={collapsed ? "Lebarkan menu" : "Ciutkan menu"}
        >
          {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          <span className={cn("hidden", expanded && "lg:inline")}>Ciutkan</span>
        </Button>
      </div>
    </aside>
  );
}
