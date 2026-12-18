import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router";
import { Search } from "lucide-react";
import { BrandMark } from "@/components/brand";
import { ErrorBoundary } from "@/components/error-boundary";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { useStoredBoolean } from "@/hooks/use-stored-state";
import { StaffChat } from "@/features/chat/staff-chat";
import { loadWhatsapp } from "@/features/whatsapp/api";
import { useRequest } from "@/hooks/use-request";
import { formatToday } from "@/lib/format";
import { BottomNav } from "./bottom-nav";
import { CommandPalette } from "./command-palette";
import { navItems, visibleNav } from "./nav";
import { AppSidebar } from "./sidebar";
import { UserMenu } from "./user-menu";

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

export function AppShell() {
  const { pathname } = useLocation();
  const title = navItems.find((item) => pathname.startsWith(item.to))?.label ?? "Shafwah POS";
  const [searchOpen, setSearchOpen] = useState(false);
  // Terbuka secara default di laptop (≥1024px); di tablet mulai sebagai rail ikon. Disimpan per perangkat.
  const [sidebarOpen, setSidebarOpen] = useStoredBoolean(
    "shafwah.sidebar-v5-open",
    typeof window === "undefined" || window.innerWidth >= 1024,
  );
  const whatsapp = useRequest("whatsapp-menu", loadWhatsapp);
  const items = visibleNav(whatsapp.state.status === "success" && whatsapp.state.data.enabled);

  useEffect(() => {
    const previous = document.title;
    document.title = `${title} · Shafwah POS`;
    return () => {
      document.title = previous;
    };
  }, [title]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <SidebarProvider
      open={sidebarOpen}
      onOpenChange={setSidebarOpen}
      className="h-dvh overflow-hidden print:block print:h-auto print:overflow-visible print:bg-white"
    >
      <AppSidebar items={items} />
      <SidebarInset className="min-h-0 min-w-0 overflow-hidden print:m-0 print:overflow-visible print:shadow-none">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4 lg:px-6 print:hidden">
          <SidebarTrigger className="-ml-1 hidden md:inline-flex" />
          <Separator
            orientation="vertical"
            className="mx-2 hidden data-[orientation=vertical]:h-4 md:block"
          />
          <BrandMark className="size-7 md:hidden" />
          <h1 className="truncate text-base font-medium">{title}</h1>
          <div className="ml-auto flex items-center gap-2">
            <p className="hidden text-sm text-muted-foreground 2xl:block">{formatToday()}</p>
            <Button
              variant="outline"
              onClick={() => setSearchOpen(true)}
              className="hidden w-56 justify-start bg-muted/50 px-3 font-normal text-muted-foreground shadow-none md:inline-flex lg:w-72"
            >
              <Search aria-hidden />
              <span className="flex-1 truncate text-left">Cari pelanggan atau halaman…</span>
              <kbd className="pointer-events-none inline-flex h-5 items-center rounded border bg-background px-1.5 font-mono text-[11px] font-medium text-muted-foreground">
                {isMac ? "⌘K" : "Ctrl K"}
              </kbd>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground md:hidden"
              onClick={() => setSearchOpen(true)}
              aria-label="Cari pelanggan atau halaman"
            >
              <Search />
            </Button>
            <StaffChat />
            <div className="md:hidden">
              <UserMenu />
            </div>
          </div>
        </header>
        <div className="min-h-0 flex-1 print:overflow-visible">
          <ErrorBoundary key={pathname}>
            <Outlet />
          </ErrorBoundary>
        </div>
        <BottomNav items={items} />
      </SidebarInset>
      <CommandPalette items={items} open={searchOpen} onOpenChange={setSearchOpen} />
    </SidebarProvider>
  );
}
