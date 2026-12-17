import { useState } from "react";
import { useSearchParams } from "react-router";
import { CircleAlert, Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from "@/components/ui/empty";

type Tab = "menu" | "paket";

type Sheet<T> = { open: boolean; item: T | null };
const closed = { open: false, item: null };

type Pending = { kind: "menu"; item: Treatment } | { kind: "paket"; item: TreatmentPackage };

function LoadingState() {
  return (
    <div className="space-y-4" role="status" aria-label="Memuat katalog">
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
          <Empty className="border border-solid bg-card shadow-xs">
            <EmptyHeader>
              <EmptyMedia variant="icon" className="text-destructive">
                <CircleAlert />
              </EmptyMedia>
              <EmptyDescription>{catalog.state.message}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button onClick={catalog.retry}>Coba lagi</Button>
            </EmptyContent>
          </Empty>
        )}

        {data && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Tabs value={tab} onValueChange={(value) => go({ tab: value as Tab })}>
                <TabsList aria-label="Jenis katalog">
                  {(
                    [
                      ["menu", "Menu satuan", activeMenus.length],
                      ["paket", "Paket", activePackages],
                    ] as const
                  ).map(([value, text, count]) => (
                    <TabsTrigger key={value} value={value}>
                      {text}
                      <span className="text-xs tabular text-muted-foreground">{count}</span>
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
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

            {unrated > 0 && (
              <Alert className="[&>svg]:text-warning" role="status">
                <CircleAlert aria-hidden />
                <AlertDescription>
                  {unrated} menu aktif belum punya tarif komisi, jadi komisinya tercatat Rp 0.
                </AlertDescription>
              </Alert>
            )}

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
