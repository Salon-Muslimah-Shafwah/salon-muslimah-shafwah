import { useState } from "react";
import { CircleAlert, Pencil, Plus, Scissors } from "lucide-react";
import { toast } from "sonner";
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
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

function LoadingState() {
  return (
    <div className="space-y-4" role="status" aria-label="Memuat stylist">
      <Skeleton className="h-12 w-60 rounded-xl" />
      <div className={grid}>
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} className="h-40 rounded-xl" />
        ))}
      </div>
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
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-5 pb-28 md:space-y-5 md:px-6 md:pb-8">
        {request.state.status === "loading" && <LoadingState />}

        {request.state.status === "error" && (
          <Empty className="border border-solid bg-card shadow-xs">
            <EmptyHeader>
              <EmptyMedia variant="icon" className="text-destructive">
                <CircleAlert />
              </EmptyMedia>
              <EmptyDescription>{request.state.message}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button onClick={request.retry}>Coba lagi</Button>
            </EmptyContent>
          </Empty>
        )}

        {staff && (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0 flex-1 basis-64">
                <h2 className="text-xl leading-tight font-semibold">{active} stylist aktif</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Yang aktif bisa dipilih di Kasir dan reservasi.
                </p>
              </div>
              <Button onClick={() => setForm({ open: true, item: null })}>
                <Plus />
                Tambah Stylist
              </Button>
            </div>

            {!staff.length && (
              <Empty className="border border-solid bg-card">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Scissors />
                  </EmptyMedia>
                  <EmptyTitle>Belum ada stylist</EmptyTitle>
                  <EmptyDescription>
                    Tambahkan minimal satu stylist supaya Kasir bisa mencatat siapa yang mengerjakan
                    layanan.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            )}

            {active > 0 && (
              <ul aria-label="Stylist aktif" className={grid}>
                {staff.filter(isActive).map((item) => (
                  <StylistCard
                    key={item.id}
                    stylist={item}
                    busy={busyId === item.id}
                    onEdit={() => setForm({ open: true, item })}
                    onToggle={() => setPending({ open: true, item })}
                  />
                ))}
              </ul>
            )}

            {staff.length > active && (
              <section aria-labelledby="stylist-inactive" className="space-y-3 pt-3">
                <div>
                  <h2 id="stylist-inactive" className="text-base font-semibold">
                    Nonaktif
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Riwayat komisi dan gajinya tetap tersimpan.
                  </p>
                </div>
                <ul className={grid}>
                  {staff
                    .filter((item) => !isActive(item))
                    .map((item) => (
                      <StylistCard
                        key={item.id}
                        stylist={item}
                        busy={busyId === item.id}
                        onEdit={() => setForm({ open: true, item })}
                        onToggle={() => void setActive(item, true)}
                      />
                    ))}
                </ul>
              </section>
            )}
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

const grid = "grid gap-4 sm:grid-cols-2 xl:grid-cols-3";

function StylistCard({
  stylist,
  busy,
  onEdit,
  onToggle,
}: {
  stylist: Staff;
  busy: boolean;
  onEdit: () => void;
  onToggle: () => void;
}) {
  const on = isActive(stylist);
  return (
    <li
      className={cn(
        "flex flex-col gap-4 rounded-xl border p-5",
        on ? "bg-card shadow-xs" : "border-dashed",
      )}
    >
      <div className="flex items-center gap-4">
        <UserAvatar name={stylist.name} size="lg" className={cn(!on && "opacity-60")} />
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              "truncate text-xl leading-tight font-semibold",
              !on && "text-muted-foreground",
            )}
            title={stylist.name}
          >
            {stylist.name}
          </p>
          {stylist.role && (
            <p className="mt-0.5 truncate text-sm text-muted-foreground">{stylist.role}</p>
          )}
          <p className="truncate text-sm text-muted-foreground tabular">
            {stylist.phoneNumber ? maskPhone(stylist.phoneNumber) : "No. HP belum diisi"}
          </p>
        </div>
      </div>
      <div className="mt-auto flex gap-2">
        <Button
          variant="outline"
          className="flex-1"
          aria-label={`Ubah ${stylist.name}`}
          onClick={onEdit}
        >
          <Pencil />
          Ubah
        </Button>
        <Button
          variant={on ? "ghost" : "outline"}
          className={cn("flex-1", on && "text-muted-foreground hover:text-destructive")}
          disabled={busy}
          aria-label={`${on ? "Nonaktifkan" : "Aktifkan"} ${stylist.name}`}
          onClick={onToggle}
        >
          {on ? "Nonaktifkan" : "Aktifkan"}
        </Button>
      </div>
    </li>
  );
}
