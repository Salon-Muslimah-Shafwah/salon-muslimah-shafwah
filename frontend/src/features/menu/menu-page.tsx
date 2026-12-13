import { useState } from "react";
import { useSearchParams } from "react-router";
import { CircleAlert, FolderTree, Package, Percent, Plus, Scissors } from "lucide-react";
import { toast } from "sonner";
import { StatCard } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import { segmentedGroup, segmentedItem } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { useRequest } from "@/hooks/use-request";
import { errorMessage } from "@/lib/errors";
import type { Category, Id, Treatment, TreatmentPackage } from "@/types/api";
import { loadCatalog, savePackage, saveService } from "./api";
import { ALL_CATEGORIES, toggledPackage, toggledService, UNCATEGORIZED } from "./catalog";
import { CategoryDialog, DeactivateDialog } from "./dialogs";
import { PackageFormSheet } from "./package-form";
import { PackageList } from "./package-list";
import { ServiceFormSheet } from "./service-form";
import { ServiceList, type ListFilters } from "./service-list";

type Tab = "menu" | "paket";

type Sheet<T> = { open: boolean; item: T | null };
const closed = { open: false, item: null };

type Pending = { kind: "menu"; item: Treatment } | { kind: "paket"; item: TreatmentPackage };

function LoadingState() {
  return (
    <div className="space-y-4" role="status" aria-label="Memuat katalog">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-12 rounded-xl" />
      <Skeleton className="h-96 rounded-xl" />
    </div>
  );
}

/** Kelola Menu & Harga (mockup 10): menu satuan per kategori, paket, harga, dan tarif komisi. */
export function MenuPage() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get("tab") === "paket" ? "paket" : "menu";
  const catalog = useRequest("menu-catalog", loadCatalog);
  const [menuFilters, setMenuFilters] = useState<ListFilters>({ query: "", showInactive: false });
  const [packFilters, setPackFilters] = useState<ListFilters>({ query: "", showInactive: false });
  // `open` terpisah dari `item` supaya judul form tidak berganti selama animasi tutup.
  const [serviceSheet, setServiceSheet] = useState<Sheet<Treatment>>(closed);
  const [packageSheet, setPackageSheet] = useState<Sheet<TreatmentPackage>>(closed);
  const [categoryDialog, setCategoryDialog] = useState<Sheet<Category>>(closed);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busyId, setBusyId] = useState<Id | null>(null);

  const data = catalog.state.status === "success" ? catalog.state.data : null;
  const categories = data?.categories ?? [];
  const requested = params.get("kategori") ?? ALL_CATEGORIES;
  const category =
    requested === UNCATEGORIZED || categories.some((item) => item.id === requested)
      ? requested
      : ALL_CATEGORIES;

  function go(next: { tab?: Tab; kategori?: string }) {
    const nextTab = next.tab ?? tab;
    const kategori = next.kategori ?? category;
    const search: Record<string, string> = {};
    if (nextTab === "paket") search.tab = "paket";
    else if (kategori !== ALL_CATEGORIES) search.kategori = kategori;
    setParams(search, { replace: true });
  }

  async function setActive(target: Pending, active: boolean) {
    setBusyId(target.item.id);
    try {
      if (target.kind === "menu")
        await saveService(toggledService(target.item, active), target.item.id);
      else await savePackage(toggledPackage(target.item, active), target.item.id);
      const label = target.kind === "menu" ? "Menu" : "Paket";
      toast.success(`${label} ${target.item.title} ${active ? "diaktifkan" : "dinonaktifkan"}`);
      setPending(null);
      catalog.refresh();
    } catch (caught) {
      toast.error(
        errorMessage(
          caught,
          "Status gagal diubah. Buka Edit untuk melengkapi data lalu coba lagi.",
        ),
      );
    } finally {
      setBusyId(null);
    }
  }

  function toggle(target: Pending) {
    if (target.item.active) setPending(target);
    else void setActive(target, true);
  }

  const treatments = data?.treatments ?? [];
  const packages = data?.packages ?? [];
  const activeMenus = treatments.filter((item) => item.active);
  const unrated = activeMenus.filter((item) => item.staffCommissionValue === null).length;
  const activePackages = packages.filter((item) => item.active).length;

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-7xl space-y-4 px-4 py-5 pb-28 md:space-y-5 md:px-6 md:pb-8">
        {catalog.state.status === "loading" && <LoadingState />}

        {catalog.state.status === "error" && (
          <div className="flex flex-col items-center gap-3 rounded-xl border bg-card p-8 text-center shadow-card">
            <CircleAlert className="size-8 text-destructive" aria-hidden />
            <p className="text-muted-foreground">{catalog.state.message}</p>
            <Button onClick={catalog.retry}>Coba lagi</Button>
          </div>
        )}

        {data && (
          <>
            <section
              aria-label="Ringkasan katalog"
              className="grid grid-cols-2 gap-4 lg:grid-cols-4"
            >
              <StatCard
                label="Menu aktif"
                value={activeMenus.length}
                icon={Scissors}
                tone="green"
                footer={`${treatments.length - activeMenus.length} nonaktif`}
              />
              <StatCard
                label="Paket aktif"
                value={activePackages}
                icon={Package}
                tone="violet"
                footer="Komisi 10% per paket"
              />
              <StatCard
                label="Kategori"
                value={categories.length}
                icon={FolderTree}
                tone="blue"
                footer="Pengelompokan di Kasir"
              />
              <StatCard
                label="Komisi belum diisi"
                value={unrated}
                icon={Percent}
                tone="amber"
                footer={unrated ? "Menu aktif, komisi Rp 0" : "Semua menu aktif bertarif"}
              />
            </section>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className={segmentedGroup} role="group" aria-label="Jenis katalog">
                {(
                  [
                    ["menu", "Menu satuan", treatments.length],
                    ["paket", "Paket", packages.length],
                  ] as const
                ).map(([value, text, count]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={tab === value}
                    className={segmentedItem(tab === value)}
                    onClick={() => go({ tab: value })}
                  >
                    {text}
                    <span className="text-xs tabular opacity-70">{count}</span>
                  </button>
                ))}
              </div>
              <Button
                onClick={() =>
                  tab === "menu"
                    ? setServiceSheet({ open: true, item: null })
                    : setPackageSheet({ open: true, item: null })
                }
              >
                <Plus />
                <span className="sm:hidden">Tambah</span>
                <span className="hidden sm:inline">
                  {tab === "menu" ? "Tambah Menu" : "Tambah Paket"}
                </span>
              </Button>
            </div>

            {tab === "menu" ? (
              <ServiceList
                treatments={treatments}
                categories={categories}
                category={category}
                onCategory={(kategori) => go({ kategori })}
                filters={menuFilters}
                onFilters={setMenuFilters}
                busyId={busyId}
                onEdit={(item) => setServiceSheet({ open: true, item })}
                onToggle={(item) => toggle({ kind: "menu", item })}
                onAddCategory={() => setCategoryDialog({ open: true, item: null })}
                onEditCategory={(item) => setCategoryDialog({ open: true, item })}
              />
            ) : (
              <PackageList
                packages={packages}
                categories={categories}
                filters={packFilters}
                onFilters={setPackFilters}
                busyId={busyId}
                onEdit={(item) => setPackageSheet({ open: true, item })}
                onToggle={(item) => toggle({ kind: "paket", item })}
              />
            )}
          </>
        )}
      </div>

      <ServiceFormSheet
        open={serviceSheet.open}
        onOpenChange={(open) => setServiceSheet((current) => ({ ...current, open }))}
        treatment={serviceSheet.item}
        categories={categories}
        defaultCategoryId={
          category === ALL_CATEGORIES || category === UNCATEGORIZED ? "" : category
        }
        onSaved={catalog.refresh}
      />
      <PackageFormSheet
        open={packageSheet.open}
        onOpenChange={(open) => setPackageSheet((current) => ({ ...current, open }))}
        pack={packageSheet.item}
        treatments={treatments}
        categories={categories}
        onSaved={catalog.refresh}
      />
      <CategoryDialog
        open={categoryDialog.open}
        onOpenChange={(open) => setCategoryDialog((current) => ({ ...current, open }))}
        category={categoryDialog.item}
        onSaved={(saved) => {
          catalog.refresh();
          if (!categoryDialog.item) go({ tab: "menu", kategori: saved.id });
        }}
      />
      <DeactivateDialog
        target={pending ? { kind: pending.kind, title: pending.item.title } : null}
        saving={!!pending && busyId === pending.item.id}
        onCancel={() => setPending(null)}
        onConfirm={() => pending && void setActive(pending, false)}
      />
    </div>
  );
}
