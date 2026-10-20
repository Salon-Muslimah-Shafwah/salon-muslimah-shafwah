"use client";
import { useState } from "react";
import Link from "next/link";
import { paySale } from "./api";
import { TransactionHistory } from "./transaction-history";
import { priceSale } from "@/lib/rules";
import { rupiah } from "@/lib/format";
import { Button } from "@/components/ui/button";
import type { Booking, Catalog, Customer, Sale } from "@/types/api";
type CartLine = {
  id: string;
  kind: "SERVICE" | "PRODUCT";
  name: string;
  price: number;
  quantity: number;
};
export function Pos({
  catalog,
  customers,
  reservation,
  owner,
}: {
  catalog: Catalog;
  customers: Customer[];
  reservation?: Booking;
  owner: boolean;
}) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customerId, setCustomerId] = useState(reservation?.customerId ?? "");
  const [method, setMethod] = useState<"CASH" | "BANK_TRANSFER" | "QRIS_MANUAL">("CASH");
  const [verified, setVerified] = useState(false),
    [tendered, setTendered] = useState(0),
    [points, setPoints] = useState(0);
  const [requestKey, setRequestKey] = useState("");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [invoice, setInvoice] = useState<Sale | null>(null);
  const customer = customers.find((c) => c.id === customerId);
  const membership = customer?.membership;
  const discountBps =
    membership && (!membership.expiresAt || new Date(membership.expiresAt) > new Date())
      ? membership.tier.discountBps
      : 0;
  const lines = [
    ...(reservation?.services.map((s) => ({ unitPrice: s.unitPrice, quantity: 1 })) ?? []),
    ...cart.map((c) => ({ unitPrice: c.price, quantity: c.quantity })),
  ];
  let total = 0;
  let calculationError = "";
  try {
    if (lines.length)
      total = priceSale(
        lines,
        discountBps,
        catalog.settings.taxBps,
        points,
        catalog.settings.pointValue,
        catalog.settings.earnPerRupiah,
      ).total;
  } catch (error) {
    calculationError = error instanceof Error ? error.message : "Periksa nilai keranjang.";
  }
  const add = (id: string, kind: "SERVICE" | "PRODUCT") => {
    const source =
      kind === "SERVICE"
        ? catalog.services.find((s) => s.id === id)
        : catalog.products.find((p) => p.id === id);
    if (!source) return;
    setRequestKey(crypto.randomUUID());
    setCart((current) =>
      current.some((c) => c.id === id && c.kind === kind)
        ? current.map((c) =>
            c.id === id && c.kind === kind ? { ...c, quantity: c.quantity + 1 } : c,
          )
        : [...current, { id, kind, name: source.name, price: source.price, quantity: 1 }],
    );
  };
  return (
    <>
      <h1>Kasir dan transaksi</h1>
      <p>
        {reservation
          ? "Pembayaran reservasi selesai. Layanan dan harga mengikuti catatan reservasi."
          : "Penjualan langsung untuk layanan dan produk."}
      </p>
      <fieldset disabled={busy || !!invoice} className="pos-controls">
        <div className="booking-layout">
          <div>
            <label>
              Pelanggan
              <select
                value={customerId}
                disabled={!!reservation || busy}
                onChange={(event) => {
                  setCustomerId(event.target.value);
                  setRequestKey(crypto.randomUUID());
                }}
              >
                <option value="">Pelanggan umum</option>
                {customers.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.name} · {c.phone}
                  </option>
                ))}
              </select>
            </label>
            {!reservation && (
              <label>
                Tambahkan layanan
                <select value="" onChange={(event) => add(event.target.value, "SERVICE")}>
                  <option value="">Pilih layanan</option>
                  {catalog.services
                    .filter((s) => s.active)
                    .map((s) => (
                      <option value={s.id} key={s.id}>
                        {s.name} · {rupiah(s.price)}
                      </option>
                    ))}
                </select>
              </label>
            )}
            <label>
              Tambahkan produk
              <select value="" onChange={(event) => add(event.target.value, "PRODUCT")}>
                <option value="">Pilih produk</option>
                {catalog.products
                  .filter((p) => p.active && p.stock > 0)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · stok {p.stock} · {rupiah(p.price)}
                    </option>
                  ))}
              </select>
            </label>
            {reservation?.services.map((s) => (
              <div className="summary-row" key={s.name}>
                <span>{s.name} × 1</span>
                <span>{rupiah(s.unitPrice)}</span>
              </div>
            ))}
            {cart.map((item) => (
              <div className="summary-row" key={`${item.kind}:${item.id}`}>
                <span>
                  {item.name} × {item.quantity}
                </span>
                <div>
                  {rupiah(item.price * item.quantity)}{" "}
                  <Button
                    variant="outline"
                    onClick={() => {
                      setCart(cart.filter((c) => !(c.id === item.id && c.kind === item.kind)));
                      setRequestKey(crypto.randomUUID());
                    }}
                  >
                    Hapus
                  </Button>
                </div>
              </div>
            ))}
            {!lines.length && <p>Keranjang kosong. Tambahkan layanan atau produk.</p>}
          </div>
          <form
            className="summary form"
            onSubmit={async (event) => {
              event.preventDefault();
              setBusy(true);
              setError("");
              const key = requestKey || crypto.randomUUID();
              setRequestKey(key);
              try {
                const sale = await paySale({
                  requestKey: key,
                  customerId: customerId || undefined,
                  reservationId: reservation?.id,
                  items: cart.map((c) => ({ id: c.id, kind: c.kind, quantity: c.quantity })),
                  method,
                  verified,
                  tendered,
                  redeemPoints: points,
                });
                setInvoice(sale);
              } catch (error) {
                setError(error instanceof Error ? error.message : "Pembayaran gagal.");
              } finally {
                setBusy(false);
              }
            }}
          >
            <h2>Ringkasan pembayaran</h2>
            <p>
              Diskon member: {discountBps / 100}% · Pajak: {catalog.settings.taxBps / 100}%
            </p>
            <label>
              Poin yang digunakan
              <input
                type="number"
                min="0"
                step="1"
                value={points}
                disabled={!customerId || busy}
                onChange={(event) => {
                  setPoints(Number(event.target.value));
                  setRequestKey(crypto.randomUUID());
                }}
              />
            </label>
            <strong className="total">{rupiah(total)}</strong>
            <p className="small muted">Total akhir diverifikasi oleh server.</p>
            <label>
              Metode
              <select
                value={method}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === "CASH" || value === "BANK_TRANSFER" || value === "QRIS_MANUAL")
                    setMethod(value);
                  setVerified(false);
                  setRequestKey(crypto.randomUUID());
                }}
              >
                <option value="CASH">Tunai</option>
                <option value="BANK_TRANSFER">Transfer bank (manual)</option>
                <option value="QRIS_MANUAL">QRIS (manual)</option>
              </select>
            </label>
            {method !== "CASH" && (
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={verified}
                  onChange={(event) => setVerified(event.target.checked)}
                />
                Pembayaran sudah saya verifikasi
              </label>
            )}
            <label>
              {method === "CASH" ? "Uang diterima" : "Nominal terverifikasi"}
              <input
                required
                type="number"
                min="0"
                step="1"
                value={tendered}
                onChange={(event) => {
                  setTendered(Number(event.target.value));
                  setRequestKey(crypto.randomUUID());
                }}
              />
            </label>
            <p>Kembalian: {rupiah(Math.max(0, tendered - total))}</p>
            {(error || calculationError) && (
              <p role="alert" className="field-error">
                {error || calculationError}
              </p>
            )}
            <Button disabled={busy || !lines.length || !!invoice || !!calculationError}>
              {busy ? "Memproses..." : "Simpan pembayaran lunas"}
            </Button>
            {invoice && (
              <p role="status">
                Pembayaran tercatat.{" "}
                <Link href={`/invoice/${invoice.id}`}>Buka dan cetak invoice</Link> ·{" "}
                <a href="/admin/kasir">Transaksi baru</a>
              </p>
            )}
          </form>
        </div>
      </fieldset>
      <TransactionHistory key={invoice?.id ?? "initial"} owner={owner} />
    </>
  );
}
