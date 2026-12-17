import { useState } from "react";
import { ChevronDown, KeyRound, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { UserAvatar } from "@/components/user-avatar";
import { AccountDialog } from "@/features/auth/account-dialog";
import { useAdmin, useSession } from "@/features/auth/session";

/** Avatar + nama di topbar; menu berisi akun, ganti kata sandi, dan Keluar. */
export function UserMenu() {
  const admin = useAdmin();
  const { logout } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  return (
    <>
      <Popover open={menuOpen} onOpenChange={setMenuOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="flex min-h-11 items-center gap-2.5 rounded-lg px-1.5 text-left transition-colors duration-150 hover:bg-muted md:min-h-10 lg:pr-2.5"
            aria-label={`Akun ${admin.name}`}
          >
            <UserAvatar name={admin.name} />
            <span className="hidden leading-tight lg:block">
              <span className="block max-w-40 truncate text-sm font-semibold">{admin.name}</span>
              <span className="block text-xs text-muted-foreground">Admin</span>
            </span>
            <ChevronDown className="hidden size-4 text-muted-foreground lg:block" aria-hidden />
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-60 p-2">
          <div className="flex items-center gap-3 px-2 py-2">
            <UserAvatar name={admin.name} />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-sm font-semibold">{admin.name}</span>
              <span className="block text-xs text-muted-foreground">Admin · @{admin.username}</span>
            </span>
          </div>
          <Button
            variant="ghost"
            className="mt-1 w-full justify-start text-muted-foreground"
            onClick={() => {
              setMenuOpen(false);
              setAccountOpen(true);
            }}
          >
            <KeyRound />
            Akun & kata sandi
          </Button>
          <Button
            variant="ghost"
            className="w-full justify-start text-muted-foreground"
            onClick={() => void logout()}
          >
            <LogOut />
            Keluar
          </Button>
        </PopoverContent>
      </Popover>
      <AccountDialog open={accountOpen} onOpenChange={setAccountOpen} />
    </>
  );
}
