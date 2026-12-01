import { NavLink } from "react-router";
import { LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { BrandMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { useAdmin, useSession } from "@/features/auth/session";
import { useStoredBoolean } from "@/hooks/use-stored-state";
import { cn } from "@/lib/utils";
import { navItems } from "./nav";
import { UserAvatar } from "./user-avatar";

/**
 * md: rail ikon 72px. lg+: sidebar 240px yang bisa diciutkan ke rail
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
        "hidden w-[72px] shrink-0 flex-col border-r bg-card md:flex print:hidden",
        expanded && "lg:w-60",
      )}
    >
      <div
        className={cn(
          "flex h-16 items-center justify-center border-b",
          expanded && "lg:justify-start lg:px-4",
        )}
      >
        <BrandMark />
        <span className={cn("ml-2.5 hidden leading-tight", expanded && "lg:block")}>
          <span className="block font-bold text-primary">Shafwah</span>
          <span className="block text-xs text-muted-foreground">Salon Muslimah</span>
        </span>
      </div>

      <nav aria-label="Menu utama" className="flex-1 space-y-1 overflow-y-auto p-2.5">
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                "flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                expanded && "lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-sm",
                isActive && "bg-primary-soft text-primary hover:bg-primary-soft hover:text-primary",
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
            "flex justify-center py-1.5",
            expanded && "lg:justify-start lg:gap-2.5 lg:px-1.5",
          )}
        >
          <UserAvatar name={admin.name} />
          <span className={cn("hidden min-w-0 leading-tight", expanded && "lg:block")}>
            <span className="block truncate text-sm font-medium">{admin.name}</span>
            <span className="block text-xs text-muted-foreground">Admin</span>
          </span>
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
