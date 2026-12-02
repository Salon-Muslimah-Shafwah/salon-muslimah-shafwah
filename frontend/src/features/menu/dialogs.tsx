import { useState, type FormEvent } from "react";
import { LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/lib/errors";
import type { Category } from "@/types/api";
import { saveCategory } from "./api";
import { categoryInput } from "./catalog";
import { FieldError, FormFailure } from "./form-parts";

/** Tambah atau ubah nama kategori. Kategori belum bisa dihapus (API tidak menyediakan). */
export function CategoryDialog({
  open,
  onOpenChange,
  category,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category: Category | null;
  onSaved: (category: Category) => void;
}) {
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={category ? "Ubah Kategori" : "Tambah Kategori"}
      description="Kategori mengelompokkan menu di Kasir dan di rekap komisi."
    >
      {open && (
        <CategoryForm
          key={category?.id ?? "new"}
          category={category}
          onCancel={() => onOpenChange(false)}
          onSaved={(saved) => {
            onSaved(saved);
            onOpenChange(false);
          }}
        />
      )}
    </ResponsiveDialog>
  );
}

function CategoryForm({
  category,
  onCancel,
  onSaved,
}: {
  category: Category | null;
  onCancel: () => void;
  onSaved: (category: Category) => void;
}) {
  const [title, setTitle] = useState(category?.title ?? "");
  const [subTitle, setSubTitle] = useState(category?.subTitle ?? "");
  const [error, setError] = useState<string>();
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure(null);
    const result = categoryInput({ title, subTitle }, category);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(undefined);
    setSaving(true);
    try {
      const saved = await saveCategory(result.input, category?.id);
      toast.success(category ? "Kategori diperbarui" : "Kategori ditambahkan");
      onSaved(saved);
    } catch (caught) {
      setFailure(errorMessage(caught, "Kategori gagal disimpan. Silakan coba lagi."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="category-title">Nama kategori*</Label>
        <Input
          id="category-title"
          autoComplete="off"
          placeholder="Contoh: Perawatan Rambut"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? "category-title-error" : undefined}
        />
        <FieldError id="category-title-error" message={error} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="category-subtitle">Keterangan</Label>
        <Input
          id="category-subtitle"
          autoComplete="off"
          placeholder="Opsional"
          value={subTitle}
          onChange={(event) => setSubTitle(event.target.value)}
        />
      </div>
      <FormFailure message={failure} />
      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <LoaderCircle className="animate-spin" aria-hidden />}
          {category ? "Simpan" : "Tambah Kategori"}
        </Button>
      </div>
    </form>
  );
}

/** Konfirmasi sebelum menonaktifkan menu atau paket (mockup 10). */
export function DeactivateDialog({
  target,
  saving,
  onCancel,
  onConfirm,
}: {
  target: { kind: "menu" | "paket"; title: string } | null;
  saving: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <ResponsiveDialog
      open={!!target}
      onOpenChange={(open) => !open && !saving && onCancel()}
      title={target ? `Nonaktifkan ${target.kind} ${target.title}?` : "Nonaktifkan"}
      description={`${target?.kind === "paket" ? "Paket" : "Menu"} tidak akan muncul di Kasir. Riwayat transaksi lama tetap tersimpan, dan bisa diaktifkan lagi kapan saja.`}
    >
      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>
          Batal
        </Button>
        <Button type="button" variant="destructive" disabled={saving} onClick={onConfirm}>
          {saving && <LoaderCircle className="animate-spin" aria-hidden />}
          Nonaktifkan
        </Button>
      </div>
    </ResponsiveDialog>
  );
}
