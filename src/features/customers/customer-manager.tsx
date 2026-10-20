"use client";
import { useCallback, useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { findCustomers, saveCustomer, changeMembership } from "./api";
import { customerSchema } from "@/lib/validation";
import { useResource } from "@/lib/use-resource";
import { ResourceState } from "@/components/resource-state";
import { Form } from "@/components/form";
import { Button } from "@/components/ui/button";
import type { Customer, Tier } from "@/types/api";
export function CustomerManager({ tiers, owner }: { tiers: Tier[]; owner: boolean }) {
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Customer | null>(null);
  const [create, setCreate] = useState(false);
  const load = useCallback(() => findCustomers(search), [search]);
  const state = useResource(load);
  return (
    <>
      <div className="section-title">
        <div>
          <h1>Pelanggan</h1>
          <p>Catatan pelanggan online dan kunjungan langsung.</p>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setCreate(true);
          }}
        >
          Tambah pelanggan
        </Button>
      </div>
      <label className="filter">
        Cari nama atau nomor WhatsApp
        <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
      </label>
      <ResourceState loading={state.loading} error={state.error} retry={state.refresh} />
      {state.data && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Pelanggan</th>
                <th>WhatsApp</th>
                <th>Member</th>
                <th>Reservasi</th>
                <th>Tindakan</th>
              </tr>
            </thead>
            <tbody>
              {state.data.map((customer) => (
                <tr key={customer.id}>
                  <td>
                    {customer.name}
                    <small>{customer.email}</small>
                  </td>
                  <td>{customer.phone}</td>
                  <td>{customer.membership?.tier.name ?? "REGULAR"}</td>
                  <td>{customer._count.reservations}</td>
                  <td>
                    <div className="actions">
                      <Button
                        variant="outline"
                        onClick={() => {
                          setEditing(customer);
                          setCreate(false);
                        }}
                      >
                        Ubah profil
                      </Button>
                      <Link href={`/reservasi?customerId=${customer.id}`}>Buat reservasi</Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!state.data.length && (
            <p>Tidak ada pelanggan yang cocok. Ubah pencarian atau tambahkan pelanggan.</p>
          )}
        </div>
      )}
      {(create || editing) && (
        <section className="subsection">
          <div className="section-title">
            <h2>{editing ? "Ubah pelanggan" : "Tambah pelanggan"}</h2>
            <Button
              variant="outline"
              onClick={() => {
                setEditing(null);
                setCreate(false);
              }}
            >
              Tutup formulir
            </Button>
          </div>
          <Form
            key={editing?.id ?? "new"}
            schema={customerSchema}
            defaults={{
              name: editing?.name ?? "",
              phone: editing?.phone ?? "",
              email: editing?.email ?? "",
              notes: editing?.notes ?? "",
            }}
            fields={[
              { name: "name", label: "Nama lengkap" },
              { name: "phone", label: "WhatsApp", type: "tel" },
              { name: "email", label: "Email (opsional)" },
              { name: "notes", label: "Catatan pelayanan (hindari informasi sensitif)" },
            ]}
            submit={async (data) => {
              await saveCustomer(data, editing?.id);
              await state.refresh();
            }}
          />
          {owner && editing && (
            <>
              <h3>Keanggotaan</h3>
              <Form
                schema={z.object({ tierId: z.string().min(1), expires: z.string() })}
                defaults={{
                  tierId: editing.membership?.tier.id ?? tiers[0]?.id,
                  expires: editing.membership?.expiresAt?.slice(0, 10) ?? "",
                }}
                fields={[
                  {
                    name: "tierId",
                    label: "Tingkat member",
                    options: tiers.map((t) => ({ value: t.id, label: t.name })),
                  },
                  {
                    name: "expires",
                    label: "Berlaku sampai (kosongkan jika tanpa batas)",
                    type: "date",
                  },
                ]}
                submit={async (data) => {
                  await changeMembership(editing.id, {
                    tierId: data.tierId,
                    expiresAt: data.expires
                      ? new Date(`${data.expires}T23:59:59+07:00`).toISOString()
                      : null,
                  });
                  await state.refresh();
                }}
              />
            </>
          )}
        </section>
      )}
      <p className="small muted">
        Menampilkan hingga 100 pelanggan yang cocok. Pelanggan walk-in tidak otomatis dihubungkan ke
        akun dengan nomor yang sama.
      </p>
    </>
  );
}
