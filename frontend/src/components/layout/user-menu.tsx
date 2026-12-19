import { useState } from "react";
import { ChevronsUpDown, KeyRound, LogOut, Users } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { UserAvatar } from "@/components/user-avatar";
import { AccountDialog } from "@/features/auth/account-dialog";
import { AccountsDialog } from "@/features/auth/accounts-dialog";
import { useAdmin, useSession } from "@/features/auth/session";

function AccountLabel() {
  const admin = useAdmin();
  return (
    <>
      <UserAvatar name={admin.name} size="sm" className="rounded-lg" />
      <span className="grid flex-1 text-left text-sm leading-tight">
        <span className="truncate font-medium">{admin.name}</span>
        <span className="truncate text-xs text-muted-foreground">
          {admin.isOwner ? "Owner" : "Admin"} · @{admin.username}
        </span>
      </span>
    </>
  );
}

function AccountMenu({ children, side }: { children: React.ReactNode; side: "right" | "bottom" }) {
  const { logout } = useSession();
  const admin = useAdmin();
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountsOpen, setAccountsOpen] = useState(false);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
        <DropdownMenuContent
          className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
          side={side}
          align="end"
          sideOffset={4}
        >
          <DropdownMenuLabel className="p-0 font-normal">
            <div className="flex items-center gap-2 px-1 py-1.5">
              <AccountLabel />
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem onSelect={() => setAccountOpen(true)}>
              <KeyRound />
              Akun & kata sandi
            </DropdownMenuItem>
            {admin.isOwner && (
              <DropdownMenuItem onSelect={() => setAccountsOpen(true)}>
                <Users />
                Kelola akun
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => void logout()}>
            <LogOut />
            Keluar
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AccountDialog open={accountOpen} onOpenChange={setAccountOpen} />
      {admin.isOwner && <AccountsDialog open={accountsOpen} onOpenChange={setAccountsOpen} />}
    </>
  );
}

/** Akun di kaki sidebar (blok NavUser shadcn): akun & kata sandi, dan Keluar. */
export function NavUser() {
  const { isMobile } = useSidebar();
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <AccountMenu side={isMobile ? "bottom" : "right"}>
          <SidebarMenuButton
            size="lg"
            className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
          >
            <AccountLabel />
            <ChevronsUpDown className="ml-auto size-4" />
          </SidebarMenuButton>
        </AccountMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

/** Avatar di header HP (sidebar tidak tampil di HP). */
export function UserMenu() {
  const admin = useAdmin();
  return (
    <AccountMenu side="bottom">
      <button
        type="button"
        className="inline-flex size-11 items-center justify-center rounded-md hover:bg-accent"
        aria-label={`Akun ${admin.name}`}
      >
        <UserAvatar name={admin.name} size="sm" />
      </button>
    </AccountMenu>
  );
}
