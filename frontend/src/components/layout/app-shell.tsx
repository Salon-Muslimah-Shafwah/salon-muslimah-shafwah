import { Outlet, useLocation } from "react-router";
import { BrandMark } from "@/components/brand";
import { formatToday } from "@/lib/format";
import { BottomNav } from "./bottom-nav";
import { navItems } from "./nav";
import { Sidebar } from "./sidebar";

export function AppShell() {
  const { pathname } = useLocation();
  const title = navItems.find((item) => pathname.startsWith(item.to))?.label ?? "Shafwah POS";

  return (
    <div className="flex h-dvh overflow-hidden print:block print:h-auto print:overflow-visible">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2.5 border-b bg-card px-4 md:px-6 print:hidden">
          <BrandMark className="size-6 md:hidden" />
          <h1 className="font-heading text-[22px] leading-none font-medium">{title}</h1>
          <p className="ml-auto text-xs text-muted-foreground md:text-sm">{formatToday()}</p>
        </header>
        <main className="min-h-0 flex-1 print:overflow-visible">
          <Outlet />
        </main>
        <BottomNav />
      </div>
    </div>
  );
}
