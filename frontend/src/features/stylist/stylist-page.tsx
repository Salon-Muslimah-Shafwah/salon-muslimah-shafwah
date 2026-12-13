import { useState } from "react";
import { CircleAlert, Pencil, Plus, Scissors, UserCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import { IconBadge, StatCard } from "@/components/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/user-avatar";
import { useRequest } from "@/hooks/use-request";
import { errorMessage } from "@/lib/errors";
import { maskPhone } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Id, Staff } from "@/types/api";
import { loadStylists, saveStylist } from "./api";
import { activeCount, isActive, sortStylists, toggledStylist } from "./stylist";
import { DeactivateStylistDialog, StylistDialog } from "./stylist-form";

function LoadingState() {
  return (
    <div className="space-y-4" role="status" aria-label="Memuat stylist">
      <div className="grid grid-cols-2 gap-4">
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-32 rounded-xl" />
      </div>
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}

/** Kelola stylist: tambah, ubah, nonaktifkan. Tidak ada hapus, supaya riwayat komisi/gaji utuh. */
export function StylistPage() {
  const request = useRequest("stylist", loadStylists);
  // `open` terpisah dari `item` supaya judul dialog tidak berganti selama animasi tutup.
  const [form, setForm] = useState<{ open: boolean; item: Staff | null }>({
    open: false,
    item: null,
  });
  const [pending, setPending] = useState<{ open: boolean; item: Staff | null }>({
    open: false,
    item: null,
  });
  const [busyId, setBusyId] = useState<Id | null>(null);

  const staff = request.state.status === "success" ? sortStylists(request.state.data) : null;
  const active = staff ? activeCount(staff) : 0;

  async function setActive(item: Staff, next: boolean) {
    setBusyId(item.id);
    try {
      await saveStylist(toggledStylist(item, next), item.id);
      toast.success(`${item.name} ${next ? "diaktifkan" : "dinonaktifkan"}`);
      setPending((current) => ({ ...current, open: false }));
      request.refresh();
    } catch (caught) {
      toast.error(errorMessage(caught, "Status gagal diubah. Silakan coba lagi."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-5 pb-28 md:space-y-5 md:px-6 md:pb-8">
        {request.state.status === "loading" && <LoadingState />}

        {request.state.status === "error" && (
          <div className="flex flex-col items-center gap-3 rounded-xl border bg-card p-8 text-center shadow-card">
            <CircleAlert className="size-8 text-destructive" aria-hidden />
            <p className="text-muted-foreground">{request.state.message}</p>
            <Button onClick={request.retry}>Coba lagi</Button>
          </div>
        )}

        {staff && (
          <>
            <section aria-label="Ringkasan stylist" className="grid grid-cols-2 gap-4">
              <StatCard
                label="Stylist aktif"
                value={active}
                icon={UserCheck}
                tone="green"
                footer="Bisa dipilih di Kasir dan reservasi"
              />
              <StatCard
                label="Nonaktif"
                value={staff.length - active}
                icon={UserX}
                tone="amber"
                footer="Riwayat komisi dan gaji tetap ada"
              />
            </section>

            <section
              aria-labelledby="stylist-list-title"
              className="overflow-hidden rounded-xl border bg-card shadow-card"
            >
              <div className="flex items-center justify-between gap-3 border-b px-4 py-3.5 md:px-5">
                <div className="min-w-0">
                  <h2 id="stylist-list-title" className="text-base font-semibold">
                    Daftar stylist
                  </h2>
                  <p className="text-xs text-muted-foreground tabular">{staff.length} orang</p>
                </div>
                <Button onClick={() => setForm({ open: true, item: null })}>
                  <Plus />
                  <span className="sm:hidden">Tambah</span>
                  <span className="hidden sm:inline">Tambah Stylist</span>
                </Button>
              </div>

              {!staff.length ? (
                <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
                  <IconBadge icon={Scissors} tone="green" />
                  <div>
                    <p className="font-medium">Belum ada stylist</p>
                    <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                      Tambahkan minimal satu stylist supaya Kasir bisa mencatat siapa yang
                      mengerjakan layanan.
                    </p>
                  </div>
                </div>
              ) : (
                <ul className="divide-y">
                  {staff.map((item) => {
                    const on = isActive(item);
                    return (
                      <li
                        key={item.id}
                        className={cn(
                          "flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 md:px-5",
                          !on && "bg-muted/30",
                        )}
                      >
                        <UserAvatar name={item.name} className={cn(!on && "opacity-60")} />
                        <div className="min-w-0 flex-1">
                          <p
                            className={cn("truncate font-medium", !on && "text-muted-foreground")}
                            title={item.name}
                          >
                            {item.name}
                          </p>
                          <p className="truncate text-xs text-muted-foreground tabular">
                            {[
                              item.role,
                              item.phoneNumber ? maskPhone(item.phoneNumber) : "No. HP belum diisi",
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                        <Badge variant={on ? "success" : "secondary"}>
                          {on ? "Aktif" : "Nonaktif"}
                        </Badge>
                        <div className="flex w-full gap-2 sm:w-auto">
                          <Button
                            variant="outline"
                            className="flex-1 sm:flex-none"
                            aria-label={`Ubah ${item.name}`}
                            onClick={() => setForm({ open: true, item })}
                          >
                            <Pencil />
                            Ubah
                          </Button>
                          <Button
                            variant={on ? "ghost" : "outline"}
                            className={cn("flex-1 sm:w-28 sm:flex-none", on && "text-destructive")}
                            disabled={busyId === item.id}
                            aria-label={`${on ? "Nonaktifkan" : "Aktifkan"} ${item.name}`}
                            onClick={() =>
                              on ? setPending({ open: true, item }) : void setActive(item, true)
                            }
                          >
                            {on ? "Nonaktifkan" : "Aktifkan"}
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </>
        )}
      </div>

      <StylistDialog
        open={form.open}
        onOpenChange={(open) => setForm((current) => ({ ...current, open }))}
        stylist={form.item}
        all={staff ?? []}
        onSaved={request.refresh}
      />
      <DeactivateStylistDialog
        open={pending.open}
        stylist={pending.item}
        last={!!staff && !!pending.item && activeCount(staff, pending.item.id) === 0}
        saving={!!pending.item && busyId === pending.item.id}
        onCancel={() => setPending((current) => ({ ...current, open: false }))}
        onConfirm={() => pending.item && void setActive(pending.item, false)}
      />
    </div>
  );
}
