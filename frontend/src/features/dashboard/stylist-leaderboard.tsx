import { CircleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { UserAvatar } from "@/components/user-avatar";
import { formatRupiah } from "@/lib/format";
import type { Report } from "@/types/api";
import { DashboardCard, EmptyNote } from "./dashboard-card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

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
      description="Komisi mengikuti tarif tiap menu. Komisi paket dibagi pro-rata per treatment."
      action={
        staff.length > 0 && <Badge variant="secondary">{staff.length} stylist bertugas</Badge>
      }
    >
      {staff.length === 0 ? (
        <EmptyNote>Belum ada pekerjaan stylist di periode ini.</EmptyNote>
      ) : (
        <div className="-mx-4 overflow-x-auto md:mx-0">
          <Table className="w-full min-w-[20rem] text-sm">
            <TableHeader>
              <TableRow className="border-b text-left text-xs text-muted-foreground">
                <TableHead scope="col" className="w-10 py-2 pl-4 font-medium md:pl-0">
                  #
                </TableHead>
                <TableHead scope="col" className="py-2 font-medium">
                  Stylist
                </TableHead>
                <TableHead
                  scope="col"
                  className="hidden py-2 text-right font-medium sm:table-cell print:table-cell"
                >
                  Item
                </TableHead>
                <TableHead scope="col" className="py-2 text-right font-medium">
                  Omzet
                </TableHead>
                <TableHead scope="col" className="py-2 pr-4 text-right font-medium md:pr-0">
                  Komisi
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {staff.map((s, index) => (
                <TableRow key={s.id} className="border-b last:border-0">
                  <TableCell className="py-3 print:py-1.5 pl-4 text-muted-foreground tabular md:pl-0">
                    {index + 1}
                  </TableCell>
                  <TableCell className="py-3 print:py-1.5">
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
                  </TableCell>
                  <TableCell className="hidden py-3 print:py-1.5 text-right tabular sm:table-cell print:table-cell">
                    {s.item}
                  </TableCell>
                  <TableCell className="py-3 print:py-1.5 text-right tabular">
                    {formatRupiah(s.omzet)}
                  </TableCell>
                  <TableCell className="py-3 print:py-1.5 pr-4 text-right font-medium tabular md:pr-0">
                    {formatRupiah(s.komisi)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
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
