import { Fragment } from "react";
import { NavLink } from "react-router";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { BrandMark, Wordmark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { useStoredBoolean } from "@/hooks/use-stored-state";
import { cn } from "@/lib/utils";
import { NAV_GROUPS, type NavItem } from "./nav";

/**
 * md: rail ikon 88px (label 13px). lg+: sidebar 248px berisi grup menu, terbuka secara
 * default dan bisa diciutkan ke rail (pilihan disimpan per perangkat).
 */
export function Sidebar({ items }: { items: NavItem[] }) {
  const [collapsed, setCollapsed] = useStoredBoolean("shafwah.sidebar-v3-collapsed", false);
  const expanded = !collapsed;
  const groups = NAV_GROUPS.map((label) => ({
    label,
    items: items.filter((item) => item.group === label),
  })).filter((group) => group.items.length > 0);

  return (
    <aside
      className={cn(
        "hidden w-[88px] shrink-0 flex-col border-r bg-card md:flex print:hidden",
        expanded && "lg:w-[248px]",
      )}
    >
      <div
        className={cn(
          "flex h-16 shrink-0 items-center justify-center border-b",
          expanded && "lg:justify-start lg:px-6",
        )}
      >
        <BrandMark className={cn(expanded && "lg:hidden")} />
        <Wordmark className={cn("hidden", expanded && "lg:flex")} />
      </div>

      <nav
        aria-label="Menu utama"
        className={cn("flex-1 overflow-y-auto px-2 py-4", expanded && "lg:px-4")}
      >
        {groups.map((group, index) => (
          <Fragment key={group.label}>
            {index > 0 && <hr className={cn("mx-3 my-3 border-border", expanded && "lg:hidden")} />}
            <p
              className={cn(
                "sr-only",
                expanded &&
                  "lg:not-sr-only lg:mt-5 lg:mb-2 lg:block lg:px-3 lg:text-xs lg:font-semibold lg:text-muted-foreground lg:first:mt-0",
              )}
            >
              {group.label}
            </p>
            <ul className="space-y-1">
              {group.items.map(({ to, label, icon: Icon }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    className={({ isActive }) =>
                      cn(
                        "flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg px-1 text-xs font-medium text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground",
                        expanded &&
                          "lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-sm",
                        isActive &&
                          "bg-primary-soft text-primary hover:bg-primary-soft hover:text-primary",
                        isActive &&
                          expanded &&
                          "lg:bg-primary lg:text-primary-foreground lg:shadow-xs lg:hover:bg-primary-hover lg:hover:text-primary-foreground",
                      )
                    }
                  >
                    <Icon className="size-5" aria-hidden />
                    <span>{label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </Fragment>
        ))}
      </nav>

      <div className="hidden border-t p-3 lg:block">
        <Button
          variant="ghost"
          className={cn("w-full text-muted-foreground", expanded && "justify-start")}
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? "Lebarkan menu" : "Ciutkan menu"}
          title={collapsed ? "Lebarkan menu" : "Ciutkan menu"}
        >
          {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          <span className={cn("hidden", expanded && "inline")}>Ciutkan menu</span>
        </Button>
      </div>
    </aside>
  );
}
