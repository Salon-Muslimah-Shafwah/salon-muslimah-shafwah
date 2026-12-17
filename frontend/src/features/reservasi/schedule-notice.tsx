import { TriangleAlert } from "lucide-react";

/** Peringatan jam penuh, tutup, atau stylist sibuk. Kasir tetap boleh melanjutkan. */
export function ScheduleNotice({ notices }: { notices: string[] }) {
  return (
    <div role="status">
      {notices.length > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-tone-amber-soft px-3 py-2.5 text-sm text-warning">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div className="space-y-0.5">
            {notices.map((notice) => (
              <p key={notice}>{notice}</p>
            ))}
            <p className="text-foreground">Tetap bisa disimpan bila salon sanggup.</p>
          </div>
        </div>
      )}
    </div>
  );
}
