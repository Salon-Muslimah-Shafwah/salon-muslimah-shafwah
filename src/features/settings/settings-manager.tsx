"use client";
import { useState } from "react";
import { Form } from "@/components/form";
import { Button } from "@/components/ui/button";
import { settingsSchema, tierSchema } from "@/lib/validation";
import { updateSettings, updateBusinessHours, updateTier } from "./api";
import type { Settings, Tier } from "@/types/api";
type Hours = { weekday: number; opens: number; closes: number; closed: boolean };
const days = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const asTime = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
export function SettingsManager({
  settings,
  initialHours,
  tiers,
}: {
  settings: Settings;
  initialHours: Hours[];
  tiers: Tier[];
}) {
  const [hours, setHours] = useState(initialHours),
    [message, setMessage] = useState("");
  return (
    <>
      <h1>Pengaturan salon</h1>
      <div className="two-columns">
        <section>
          <h2>Identitas dan kebijakan</h2>
          <Form
            schema={settingsSchema}
            defaults={settings}
            fields={[
              { name: "name", label: "Nama salon" },
              { name: "address", label: "Alamat salon" },
              { name: "whatsapp", label: "WhatsApp (kosongkan jika belum diatur)" },
              {
                name: "bufferMinutes",
                label: "Jeda antarkunjungan (menit)",
                type: "number",
                min: 0,
                max: 60,
              },
              {
                name: "cancellationHours",
                label: "Batas pembatalan (jam sebelum jadwal)",
                type: "number",
                min: 0,
                max: 168,
              },
              {
                name: "taxBps",
                label: "Pajak dalam basis poin (100 = 1%)",
                type: "number",
                min: 0,
                max: 10000,
              },
              {
                name: "earnPerRupiah",
                label: "Belanja untuk mendapat 1 poin (Rp)",
                type: "number",
                min: 1,
              },
              { name: "pointValue", label: "Nilai penukaran 1 poin (Rp)", type: "number", min: 1 },
              { name: "demoMode", label: "Tampilkan penanda data pengembangan", type: "checkbox" },
            ]}
            submit={async (data) => {
              await updateSettings(data);
            }}
          />
        </section>
        <section>
          <h2>Jam buka (WIB)</h2>
          <form
            className="form"
            onSubmit={async (event) => {
              event.preventDefault();
              setMessage("");
              try {
                await updateBusinessHours(hours);
                setMessage("Jam buka disimpan.");
              } catch (error) {
                setMessage(error instanceof Error ? error.message : "Gagal menyimpan.");
              }
            }}
          >
            {hours.map((hour, index) => (
              <fieldset key={hour.weekday}>
                <legend>{days[hour.weekday]}</legend>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={hour.closed}
                    onChange={(event) =>
                      setHours(
                        hours.map((h, i) =>
                          i === index ? { ...h, closed: event.target.checked } : h,
                        ),
                      )
                    }
                  />
                  Tutup
                </label>
                <div className="two-columns">
                  {(["opens", "closes"] as const).map((field) => (
                    <label key={field}>
                      {field === "opens" ? "Buka" : "Tutup"}
                      <input
                        type="time"
                        required
                        value={asTime(hour[field])}
                        onChange={(event) => {
                          const [h, m] = event.target.value.split(":").map(Number);
                          setHours(
                            hours.map((item, i) =>
                              i === index ? { ...item, [field]: h * 60 + m } : item,
                            ),
                          );
                        }}
                      />
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
            <Button>Simpan jam buka</Button>
            {message && <p role="status">{message}</p>}
          </form>
        </section>
      </div>
      <section className="subsection">
        <h2>Diskon keanggotaan</h2>
        <div className="two-columns">
          {tiers.map((tier) => (
            <div key={tier.id}>
              <h3>{tier.name}</h3>
              <Form
                schema={tierSchema}
                defaults={{ discountBps: tier.discountBps }}
                fields={[
                  {
                    name: "discountBps",
                    label: "Diskon basis poin (500 = 5%)",
                    type: "number",
                    min: 0,
                    max: 10000,
                  },
                ]}
                submit={async (data) => {
                  await updateTier(tier.id, data.discountBps);
                }}
              />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
