"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { logout } from "@/features/auth/api";
import { loadAccount, saveProfile } from "@/features/account/api";
import { listBookings } from "@/features/reservations/api";
import { listTransactions } from "@/features/sales/api";
import { Bookings } from "./bookings";
import { Form } from "./form";
import { Button } from "./ui/button";
import { profileSchema } from "@/lib/validation";
import { rupiah, statusLabel, tanggal } from "@/lib/format";
import type { Booking, Me, Sale } from "@/types/api";
export function Account() {
  const [me, setMe] = useState<Me | null>(null),
    [bookings, setBookings] = useState<Booking[]>([]),
    [sales, setSales] = useState<Sale[]>([]),
    [error, setError] = useState("");
  async function refresh() {
    const [m, b, s] = await Promise.all([loadAccount(), listBookings(), listTransactions()]);
    setMe(m);
    setBookings(b);
    setSales(s);
  }
  useEffect(() => {
    refresh().catch((e) => setError(e.message));
  }, []);
  if (!me) return <p role="status">{error || "Memuat akun dan jadwal Anda..."}</p>;
  return (
    <>
      <div className="section-title">
        <div>
          <p className="overline">Akun Shafwah</p>
          <h1>Assalamu&apos;alaikum, {me.name}.</h1>
        </div>
        <Button variant="outline" onClick={() => logout().catch((e) => setError(e.message))}>
          Keluar
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="membership-summary">
        <div>
          <span>Keanggotaan</span>
          <h2>{me.customer?.membership?.tier.name ?? "REGULAR"}</h2>
          <p>
            {me.customer?.membership?.expiresAt
              ? `Berlaku hingga ${tanggal(me.customer.membership.expiresAt)}`
              : "Tanpa batas masa berlaku"}
          </p>
        </div>
        <div>
          <span>Saldo poin</span>
          <h2>{me.balance.toLocaleString("id-ID")}</h2>
          <p>Poin diperoleh dari transaksi lunas yang memenuhi ketentuan.</p>
        </div>
      </div>
      <div className="section-title">
        <h2>Jadwal perawatan</h2>
        <Button asChild>
          <Link href="/reservasi">Reservasi perawatan</Link>
        </Button>
      </div>
      <Bookings data={bookings} role="CUSTOMER" refresh={refresh} />
      <section className="subsection">
        <h2>Transaksi dan invoice</h2>
        {!sales.length && (
          <p>Belum ada transaksi. Invoice akan muncul setelah pembayaran di salon.</p>
        )}
        {sales.map((s) => (
          <div className="summary-row" key={s.id}>
            <div>
              <Link href={`/invoice/${s.id}`}>{s.invoice}</Link>
              <small>
                {tanggal(s.createdAt)} · {statusLabel[s.status]}
              </small>
            </div>
            <strong>{rupiah(s.total)}</strong>
          </div>
        ))}
      </section>
      <div className="two-columns">
        <section>
          <h2>Profil Anda</h2>
          <Form
            schema={profileSchema}
            defaults={{ name: me.name, phone: me.customer?.phone ?? "" }}
            fields={[
              { name: "name", label: "Nama lengkap" },
              { name: "phone", label: "Nomor WhatsApp", type: "tel" },
            ]}
            submit={async (data) => {
              await saveProfile(data);
              await refresh();
            }}
          />
        </section>
        <section>
          <h2>Riwayat poin</h2>
          {!me.customer?.points.length && <p>Belum ada perubahan poin.</p>}
          {me.customer?.points.map((p) => (
            <div key={p.id} className="summary-row">
              <div>
                {p.kind === "EARN"
                  ? "Poin belanja"
                  : p.kind === "REDEEM"
                    ? "Penukaran poin"
                    : "Pembalikan refund"}
                <small>{tanggal(p.createdAt)}</small>
              </div>
              <strong>
                {p.amount > 0 ? "+" : ""}
                {p.amount}
              </strong>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
