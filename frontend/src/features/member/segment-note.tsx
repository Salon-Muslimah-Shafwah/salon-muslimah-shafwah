import { Lightbulb } from "lucide-react";
import type { SegmentMember } from "@/types/api";
import { activityLabel, needsGreeting, SEGMENT_META } from "./segment";
import { WhatsAppButton } from "./segment-list";
import { Card } from "@/components/ui/card";

/** Catatan di bawah profil untuk member yang perlu disapa (At Risk / Potensial). */
export function SegmentNote({
  member,
  lookbackDays,
}: {
  member: SegmentMember;
  lookbackDays: number;
}) {
  const meta = SEGMENT_META[member.segment];
  if (!needsGreeting(member.segment) || !meta.advice) return null;
  return (
    <Card
      role="region"
      aria-label="Saran untuk member ini"
      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center md:px-5 shadow-none"
    >
      <Lightbulb className="hidden size-5 shrink-0 text-warning sm:block" aria-hidden />
      <div className="min-w-0 flex-1 text-sm">
        <p>
          <span className="font-semibold">{member.segment}:</span> {meta.description} {meta.advice}
        </p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {activityLabel(member, lookbackDays)}. Segmen dihitung relatif terhadap member lain.
        </p>
      </div>
      <WhatsAppButton member={member} label="Sapa via WhatsApp" />
    </Card>
  );
}
