import { Crown, HeartHandshake, Hourglass, Moon, Sprout, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { MemberSegment, SegmentMember } from "@/types/api";
import { activityLabel, SEGMENT_META } from "./segment";

const ICONS: Record<MemberSegment, LucideIcon> = {
  Champions: Crown,
  Loyal: HeartHandshake,
  Potensial: Sprout,
  "At Risk": Hourglass,
  "Tidak Aktif": Moon,
};

const TONES: Record<(typeof SEGMENT_META)[MemberSegment]["tone"], string> = {
  green: "bg-success/10 text-success",
  blue: "bg-tone-blue-soft text-info",
  violet: "bg-tone-violet-soft text-tone-violet",
  amber: "bg-tone-amber-soft text-warning",
  muted: "bg-muted text-muted-foreground",
};

/** Badge segmen RFM: ikon + nama segmen; tooltip berisi arti dan angka kunjungannya. */
export function SegmentBadge({
  segment,
  member,
  lookbackDays = 180,
  className,
}: {
  segment: MemberSegment;
  member?: Pick<SegmentMember, "frequency" | "recencyDays" | "monetary">;
  lookbackDays?: number;
  className?: string;
}) {
  const Icon = ICONS[segment];
  const meta = SEGMENT_META[segment];
  const title = [
    `${segment}: ${meta.description}`,
    member && activityLabel(member, lookbackDays),
    member && `belanja ${formatRupiah(member.monetary)}`,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <Badge variant="secondary" className={cn(TONES[meta.tone], className)} title={title}>
      <Icon aria-hidden />
      {segment}
    </Badge>
  );
}
