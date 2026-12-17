import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router";
import { Search } from "lucide-react";
import { BrandMark } from "@/components/brand";
import { ErrorBoundary } from "@/components/error-boundary";
import { Button } from "@/components/ui/button";
import { StaffChat } from "@/features/chat/staff-chat";
import { loadWhatsapp } from "@/features/whatsapp/api";
import { useRequest } from "@/hooks/use-request";
import { formatToday } from "@/lib/format";
import { BottomNav } from "./bottom-nav";
import { CommandPalette } from "./command-palette";
import { navItems, visibleNav } from "./nav";
import { Sidebar } from "./sidebar";
import { UserMenu } from "./user-menu";

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

export function AppShell() {
  const { pathname } = useLocation();
  const title = navItems.find((item) => pathname.startsWith(item.to))?.label ?? "Shafwah POS";
  const [searchOpen, setSearchOpen] = useState(false);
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
    <div className="flex h-dvh overflow-hidden print:block print:h-auto print:overflow-visible">
      <Sidebar items={items} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center gap-3 px-4 md:px-6 print:hidden">
          <BrandMark className="size-6 md:hidden" />
          <h1 className="truncate text-2xl leading-tight font-bold md:text-[1.75rem]">{title}</h1>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="ml-4 hidden h-10 w-56 items-center gap-2 rounded-full border border-transparent bg-muted px-4 text-sm text-muted-foreground transition-colors duration-150 hover:border-input md:flex lg:w-80"
          >
            <Search className="size-4" aria-hidden />
            <span className="flex-1 truncate text-left">Cari pelanggan atau halaman…</span>
            <kbd className="rounded-md bg-card px-1.5 font-sans text-xs font-medium">
              {isMac ? "⌘K" : "Ctrl K"}
            </kbd>
          </button>
          <div className="ml-auto flex items-center gap-1 md:gap-3">
            <p className="hidden text-sm text-muted-foreground xl:block">{formatToday()}</p>
            <span className="hidden h-6 w-px bg-border xl:block" aria-hidden />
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
            <UserMenu />
          </div>
        </header>
        <main className="min-h-0 flex-1 print:overflow-visible">
          <ErrorBoundary key={pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
        <BottomNav items={items} />
      </div>
      <CommandPalette items={items} open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}
