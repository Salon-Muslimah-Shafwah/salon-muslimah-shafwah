import { CircleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { UserAvatar } from "@/components/user-avatar";
import { formatRupiah } from "@/lib/format";
import type { Report } from "@/types/api";
import { DashboardCard, EmptyNote } from "./dashboard-card";

export function StylistLeaderboard({
  staff,
  className,
}: {
  staff: Report["staff"];
  className?: string;
}) {
  const review = staff.reduce((sum, s) => sum + s.perluReview, 0);
  return (
    <DashboardCard
      title="Kinerja Stylist"
      className={className}
      description="Komisi mengikuti tarif tiap menu; paket 10% (asumsi, menunggu konfirmasi Owner)."
      action={
        staff.length > 0 && <Badge variant="secondary">{staff.length} stylist bertugas</Badge>
      }
    >
      {staff.length === 0 ? (
        <EmptyNote>Belum ada pekerjaan stylist di periode ini.</EmptyNote>
      ) : (
        <div className="-mx-4 overflow-x-auto md:mx-0">
          <table className="w-full min-w-[20rem] text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th scope="col" className="w-10 py-2 pl-4 font-medium md:pl-0">
                  #
                </th>
                <th scope="col" className="py-2 font-medium">
                  Stylist
                </th>
                <th
                  scope="col"
                  className="hidden py-2 text-right font-medium sm:table-cell print:table-cell"
                >
                  Item
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Omzet
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium md:pr-0">
                  Komisi
                </th>
              </tr>
            </thead>
            <tbody>
              {staff.map((s, index) => (
                <tr key={s.id} className="border-b last:border-0">
                  <td className="py-3 print:py-1.5 pl-4 text-muted-foreground tabular md:pl-0">
                    {index + 1}
                  </td>
                  <td className="py-3 print:py-1.5">
                    <span className="flex min-w-0 items-center gap-3">
                      <UserAvatar name={s.nama} size="sm" />
                      <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="truncate font-medium">{s.nama}</span>
                        {s.perluReview > 0 && (
                          <Badge
                            variant="warning"
                            title="Ada menu tanpa tarif komisi (dihitung Rp 0)"
                          >
                            <CircleAlert aria-hidden />
                            {s.perluReview} perlu review
                          </Badge>
                        )}
                      </span>
                    </span>
                  </td>
                  <td className="hidden py-3 print:py-1.5 text-right tabular sm:table-cell print:table-cell">
                    {s.item}
                  </td>
                  <td className="py-3 print:py-1.5 text-right tabular">{formatRupiah(s.omzet)}</td>
                  <td className="py-3 print:py-1.5 pr-4 text-right font-medium tabular md:pr-0">
                    {formatRupiah(s.komisi)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {review > 0 && (
        <p className="text-xs text-muted-foreground">
          {review} item memakai menu tanpa tarif komisi, dihitung Rp 0 sampai tarifnya diatur.
        </p>
      )}
    </DashboardCard>
  );
}
