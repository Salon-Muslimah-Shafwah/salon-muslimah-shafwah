import { useState } from "react";
import { Link } from "react-router";
import { ChevronLeft, ChevronRight, Lightbulb, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { formatDate, formatRupiah, maskPhone } from "@/lib/format";
import type { CustomerSegments, MemberSegment, SegmentMember } from "@/types/api";
import { SegmentBadge } from "./segment-badge";
import { greetingMessage, SEGMENT_META, whatsappLink } from "./segment";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const PAGE_SIZE = 20;

/** Tombol WhatsApp dengan pesan sapaan; nonaktif bila no. HP tidak bisa dipakai di WhatsApp. */
export function WhatsAppButton({
  member,
  label = "WhatsApp",
  labelClassName,
}: {
  member: Pick<SegmentMember, "name" | "phoneNumber" | "segment">;
  label?: string;
  /** Mis. "sr-only xl:not-sr-only" untuk tombol ikon saja di layar sempit. */
  labelClassName?: string;
}) {
  const link = whatsappLink(member.phoneNumber, greetingMessage(member.name, member.segment));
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
        title={`Buka WhatsApp dengan pesan sapaan untuk ${member.name}`}
        onClick={(event) => event.stopPropagation()}
      >
        <MessageCircle className="text-success" />
        <span className={labelClassName}>{label}</span>
      </a>
    </Button>
  );
}

/** Saran per segmen yang tampil di atas daftar (hanya segmen yang punya saran). */
export function SegmentAdvice({ segments }: { segments: MemberSegment[] }) {
  const rows = segments.filter((segment) => SEGMENT_META[segment].advice);
  if (!rows.length) return null;
  return (
    <div className="space-y-1.5 border-b bg-muted/40 px-4 py-3 text-sm md:px-5">
      <ul className="space-y-1.5">
        {rows.map((segment) => (
          <li key={segment} className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Lightbulb className="size-4 shrink-0 text-warning" aria-hidden />
            <SegmentBadge segment={segment} />
            <span className="text-muted-foreground">{SEGMENT_META[segment].description}</span>
            <span>{SEGMENT_META[segment].advice}</span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        Segmen dihitung relatif terhadap member lain, jadi bisa berubah walau member tidak
        bertransaksi.
      </p>
    </div>
  );
}

/**
 * Daftar member hasil segmentasi ("Perlu disapa" atau satu segmen): tabel di tablet/laptop,
 * kartu di HP, 20 per halaman. Data sudah difilter dan diurutkan oleh pemanggil.
 */
export function SegmentList({
  members,
  data,
  empty,
}: {
  members: SegmentMember[];
  data: CustomerSegments;
  empty: string;
}) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(members.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const first = (current - 1) * PAGE_SIZE;
  const rows = members.slice(first, first + PAGE_SIZE);

  if (!members.length)
    return <p className="px-6 py-12 text-center text-muted-foreground">{empty}</p>;

  return (
    <>
      <div className="hidden md:block">
        <Table className="w-full text-sm [&_td]:whitespace-normal [&_th]:whitespace-normal">
          <TableHeader className="border-b text-left text-muted-foreground">
            <TableRow>
              <TableHead className="px-4 py-3 font-medium">Nama</TableHead>
              <TableHead className="px-4 py-3 font-medium">Segmen</TableHead>
              <TableHead
                className="px-4 py-3 text-right font-medium lg:whitespace-nowrap"
                title={`Jumlah hari berbeda member datang dalam ${data.lookbackDays} hari terakhir`}
              >
                Hari datang ({data.lookbackDays} hr)
              </TableHead>
              <TableHead className="hidden px-4 py-3 text-right font-medium whitespace-nowrap xl:table-cell">
                Belanja ({data.lookbackDays} hr)
              </TableHead>
              <TableHead className="px-4 py-3 font-medium whitespace-nowrap">
                Terakhir datang
              </TableHead>
              <TableHead className="px-4 py-3 text-right font-medium">
                <span className="sr-only">Sapa</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((member) => (
              <TableRow key={member.id} className="hover:bg-muted/50">
                <TableCell className="px-4 py-3">
                  <span className="flex items-center gap-3">
                    <UserAvatar name={member.name} size="sm" />
                    <span className="min-w-0 leading-tight">
                      <Link
                        to={`/member/${member.id}`}
                        className="block truncate font-semibold underline-offset-4 decoration-foreground/30 hover:underline"
                      >
                        {member.name}
                      </Link>
                      <span className="text-xs text-muted-foreground tabular">
                        {maskPhone(member.phoneNumber)}
                      </span>
                    </span>
                  </span>
                </TableCell>
                <TableCell className="px-4 py-3">
                  <SegmentBadge
                    segment={member.segment}
                    member={member}
                    lookbackDays={data.lookbackDays}
                  />
                </TableCell>
                <TableCell className="px-4 py-3 text-right tabular">{member.frequency}</TableCell>
                <TableCell className="hidden px-4 py-3 text-right tabular xl:table-cell">
                  {formatRupiah(member.monetary)}
                </TableCell>
                <TableCell className="px-4 py-3">
                  <span className="block whitespace-nowrap tabular">
                    {formatDate(member.lastVisit)}
                  </span>
                  <span className="text-xs text-muted-foreground tabular">
                    {member.recencyDays} hari lalu
                  </span>
                </TableCell>
                <TableCell className="px-4 py-3 text-right">
                  <WhatsAppButton member={member} labelClassName="sr-only xl:not-sr-only" />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="divide-y md:hidden">
        {rows.map((member) => (
          <li key={member.id} className="flex items-center gap-3 px-4 py-3">
            <Link to={`/member/${member.id}`} className="flex min-w-0 flex-1 items-center gap-3">
              <UserAvatar name={member.name} />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-semibold">{member.name}</span>
                  <SegmentBadge
                    segment={member.segment}
                    member={member}
                    lookbackDays={data.lookbackDays}
                  />
                </span>
                <span className="mt-1 block text-xs text-muted-foreground tabular">
                  Datang {member.frequency} hari · terakhir {member.recencyDays} hari lalu
                </span>
              </span>
            </Link>
            <WhatsAppButton member={member} label="Sapa" />
          </li>
        ))}
      </ul>

      {pages > 1 && (
        <nav
          aria-label="Halaman"
          className="flex items-center justify-between gap-3 border-t px-4 py-3 text-sm md:px-5"
        >
          <p className="text-muted-foreground tabular">
            {first + 1}–{Math.min(first + PAGE_SIZE, members.length)} dari {members.length}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="icon"
              aria-label="Halaman sebelumnya"
              disabled={current <= 1}
              onClick={() => setPage(current - 1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Halaman berikutnya"
              disabled={current >= pages}
              onClick={() => setPage(current + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
        </nav>
      )}
    </>
  );
}
