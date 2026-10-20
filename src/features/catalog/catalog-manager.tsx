"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveTreatment, saveRetailProduct, changeStock } from "./api";
import { serviceSchema, productSchema, stockSchema } from "@/lib/validation";
import { rupiah } from "@/lib/format";
import { Form } from "@/components/form";
import { Button } from "@/components/ui/button";
import type { Catalog, Service, Product } from "@/types/api";
export function CatalogManager({
  catalog,
  owner,
  inventory = false,
}: {
  catalog: Catalog;
  owner: boolean;
  inventory?: boolean;
}) {
  const router = useRouter();
  const [service, setService] = useState<Service | null>(null),
    [product, setProduct] = useState<Product | null>(null);
  const [creating, setCreating] = useState(false),
    [stockId, setStockId] = useState("");
  return (
    <>
      <div className="section-title">
        <div>
          <h1>{inventory ? "Inventori" : "Layanan"}</h1>
          <p>
            {inventory
              ? "Pantau stok dan catat setiap penyesuaian."
              : "Menu perawatan, harga, dan durasi."}
          </p>
        </div>
        {owner && (
          <Button
            onClick={() => {
              setCreating(true);
              setService(null);
              setProduct(null);
            }}
          >
            Tambah {inventory ? "produk" : "layanan"}
          </Button>
        )}
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            {inventory ? (
              <tr>
                <th>Produk / SKU</th>
                <th>Harga jual</th>
                <th>Stok</th>
                <th>Batas minimum</th>
                <th>Status</th>
                {owner && <th>Tindakan</th>}
              </tr>
            ) : (
              <tr>
                <th>Layanan</th>
                <th>Durasi</th>
                <th>Harga</th>
                <th>Status</th>
                {owner && <th>Tindakan</th>}
              </tr>
            )}
          </thead>
          <tbody>
            {inventory
              ? catalog.products.map((p) => (
                  <tr key={p.id}>
                    <td>
                      {p.name}
                      <small>{p.sku}</small>
                    </td>
                    <td>{rupiah(p.price)}</td>
                    <td>
                      {p.stock}
                      {p.stock <= p.threshold && (
                        <strong className="field-error"> · Stok rendah</strong>
                      )}
                    </td>
                    <td>{p.threshold}</td>
                    <td>{p.active ? "Aktif" : "Nonaktif"}</td>
                    {owner && (
                      <td>
                        <div className="actions">
                          <Button
                            variant="outline"
                            onClick={() => {
                              setProduct(p);
                              setCreating(false);
                            }}
                          >
                            Ubah
                          </Button>
                          <Button variant="outline" onClick={() => setStockId(p.id)}>
                            Sesuaikan stok
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              : catalog.services.map((s) => (
                  <tr key={s.id}>
                    <td>{s.name}</td>
                    <td>{s.duration} menit</td>
                    <td>{rupiah(s.price)}</td>
                    <td>{s.active ? "Aktif" : "Nonaktif"}</td>
                    {owner && (
                      <td>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setService(s);
                            setCreating(false);
                          }}
                        >
                          Ubah
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      {!(inventory ? catalog.products.length : catalog.services.length) && (
        <p>
          Belum ada data. Pemilik dapat menambahkan {inventory ? "produk" : "layanan"} melalui
          tombol di atas.
        </p>
      )}
      {owner && (creating || service || product) && (
        <section className="subsection">
          <div className="section-title">
            <h2>
              {creating ? "Tambah" : "Ubah"} {inventory ? "produk" : "layanan"}
            </h2>
            <Button
              variant="outline"
              onClick={() => {
                setCreating(false);
                setProduct(null);
                setService(null);
              }}
            >
              Tutup formulir
            </Button>
          </div>
          {inventory ? (
            <Form
              key={product?.id ?? "new-product"}
              schema={productSchema}
              defaults={{
                name: product?.name ?? "",
                sku: product?.sku ?? "",
                cost: product?.cost ?? 0,
                price: product?.price ?? 0,
                threshold: product?.threshold ?? 5,
                active: product?.active ?? true,
              }}
              fields={[
                { name: "name", label: "Nama produk" },
                { name: "sku", label: "SKU" },
                { name: "cost", label: "Harga modal (Rp)", type: "number", min: 0 },
                { name: "price", label: "Harga jual (Rp)", type: "number", min: 0 },
                { name: "threshold", label: "Batas stok rendah", type: "number", min: 0 },
                { name: "active", label: "Produk aktif", type: "checkbox" },
              ]}
              submit={async (data) => {
                await saveRetailProduct(data, product?.id);
                router.refresh();
              }}
            />
          ) : (
            <Form
              key={service?.id ?? "new-service"}
              schema={serviceSchema}
              defaults={{
                name: service?.name ?? "",
                description: service?.description ?? "",
                categoryId: service?.categoryId ?? catalog.categories[0]?.id,
                price: service?.price ?? 0,
                duration: service?.duration ?? 60,
                active: service?.active ?? true,
              }}
              fields={[
                { name: "name", label: "Nama layanan" },
                { name: "description", label: "Deskripsi" },
                {
                  name: "categoryId",
                  label: "Kategori",
                  options: catalog.categories.map((c) => ({ value: c.id, label: c.name })),
                },
                { name: "price", label: "Harga (Rp)", type: "number", min: 0 },
                {
                  name: "duration",
                  label: "Durasi (menit)",
                  type: "number",
                  min: 15,
                  max: 480,
                  step: 15,
                },
                { name: "active", label: "Layanan aktif", type: "checkbox" },
              ]}
              submit={async (data) => {
                await saveTreatment(data, service?.id);
                router.refresh();
              }}
            />
          )}
        </section>
      )}
      {owner && stockId && (
        <section className="subsection">
          <h2>Penyesuaian stok</h2>
          <p>Gunakan jumlah positif untuk stok masuk dan negatif untuk stok keluar.</p>
          <Form
            key={stockId}
            schema={stockSchema}
            fields={[
              {
                name: "amount",
                label: "Perubahan jumlah",
                type: "number",
                min: -10000,
                max: 10000,
              },
              { name: "reason", label: "Alasan penyesuaian" },
            ]}
            submit={async (data) => {
              await changeStock(stockId, data.amount, data.reason);
              router.refresh();
            }}
          />
          <Button variant="outline" onClick={() => setStockId("")}>
            Tutup penyesuaian
          </Button>
        </section>
      )}
    </>
  );
}
