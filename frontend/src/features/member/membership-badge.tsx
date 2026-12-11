import { Badge } from "@/components/ui/badge";
import type { Customer } from "@/types/api";
import { membershipBadge, membershipStatus } from "./membership";

/** Badge status member hari ini: Member / Member · n hari lagi / Member berakhir. */
export function MembershipBadge({
  customer,
  today,
  compact,
  className,
}: {
  customer: Pick<Customer, "memberSince" | "memberUntil">;
  today: string;
  /** Teks pendek ("5 hari lagi", "Berakhir") untuk tempat sempit. */
  compact?: boolean;
  className?: string;
}) {
  const badge = membershipBadge(membershipStatus(customer, today), compact);
  if (!badge) return null;
  return (
    <Badge variant={badge.variant} className={className}>
      {badge.text}
    </Badge>
  );
}
