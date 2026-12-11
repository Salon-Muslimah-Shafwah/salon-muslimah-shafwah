import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Customer } from "@/types/api";
import { renewalReminderText } from "./membership";
import { whatsappLink } from "./segment";

/** Tombol WhatsApp pengingat perpanjangan member (segera berakhir / sudah berakhir). */
export function RenewalReminderButton({
  customer,
  today,
  label = "Ingatkan",
  labelClassName,
}: {
  customer: Pick<Customer, "name" | "phoneNumber" | "memberSince" | "memberUntil">;
  today: string;
  label?: string;
  labelClassName?: string;
}) {
  const link = whatsappLink(
    customer.phoneNumber,
    renewalReminderText(customer.name, customer, today),
  );
  if (!link)
    return (
      <Button variant="outline" disabled title="No. HP tidak bisa dipakai WhatsApp">
        <MessageCircle />
        <span className={labelClassName}>{label}</span>
      </Button>
    );
  return (
    <Button variant="outline" asChild>
      <a
        href={link}
        target="_blank"
        rel="noopener noreferrer"
        title={`Kirim pengingat perpanjangan member ke ${customer.name} lewat WhatsApp`}
        aria-label={`Ingatkan ${customer.name} lewat WhatsApp`}
        onClick={(event) => event.stopPropagation()}
      >
        <MessageCircle className="text-success" />
        <span className={labelClassName}>{label}</span>
      </a>
    </Button>
  );
}
