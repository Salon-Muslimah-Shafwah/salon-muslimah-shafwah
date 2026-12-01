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
        <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-card px-4 md:h-16 md:px-6 print:hidden">
          <BrandMark className="size-8 rounded-lg md:hidden [&_svg]:size-4" />
          <h1 className="text-lg font-semibold md:text-xl">{title}</h1>
          <p className="ml-auto text-sm text-muted-foreground">{formatToday()}</p>
        </header>
        <main className="min-h-0 flex-1 print:overflow-visible">
          <Outlet />
        </main>
        <BottomNav />
      </div>
    </div>
  );
}
