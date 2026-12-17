import { TriangleAlert } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

/** Peringatan jam penuh, tutup, atau stylist sibuk. Kasir tetap boleh melanjutkan. */
export function ScheduleNotice({ notices }: { notices: string[] }) {
  return (
    <div role="status">
      {notices.length > 0 && (
        <Alert className="[&>svg]:text-warning">
          <TriangleAlert aria-hidden />
          <AlertDescription>
            <div className="space-y-0.5">
              {notices.map((notice) => (
                <p key={notice}>{notice}</p>
              ))}
              <p className="text-foreground">Tetap bisa disimpan bila salon sanggup.</p>
            </div>
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
