"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Form } from "@/components/form";
import { Button } from "@/components/ui/button";
import { staffCreateSchema } from "@/lib/validation";
import { addStaff, saveStaff } from "./api";
import type { Service } from "@/types/api";
type Staff = {
  id: string;
  user: { name: string; email: string; role: string; active: boolean };
  services: { serviceId: string }[];
  workingHours: { weekday: number; opens: number; closes: number }[];
};
const days = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const asTime = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
const asMinute = (time: string) => {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
};
export function StaffManager({ staff, services }: { staff: Staff[]; services: Service[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<Staff | null>(null),
    [create, setCreate] = useState(false);
  const [ids, setIds] = useState<string[]>([]),
    [active, setActive] = useState(true),
    [message, setMessage] = useState("");
  const [hours, setHours] = useState<Staff["workingHours"]>([]);
  return (
    <>
      <div className="section-title">
        <h1>Staf dan terapis</h1>
        <Button onClick={() => setCreate(!create)}>Tambah staf</Button>
      </div>
      {create && (
        <Form
          schema={staffCreateSchema}
          fields={[
            { name: "name", label: "Nama staf" },
            { name: "email", label: "Email", type: "email" },
            { name: "password", label: "Kata sandi awal (minimal 12 karakter)", type: "password" },
            {
              name: "role",
              label: "Peran",
              options: [
                { value: "THERAPIST", label: "Terapis" },
                { value: "STAFF", label: "Staf perawatan" },
                { value: "CASHIER", label: "Kasir" },
                { value: "ADMIN", label: "Admin" },
              ],
            },
          ]}
          submit={async (data) => {
            await addStaff(data);
            router.refresh();
          }}
        />
      )}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Nama</th>
              <th>Email</th>
              <th>Peran</th>
              <th>Status</th>
              <th>Tindakan</th>
            </tr>
          </thead>
          <tbody>
            {staff.map((s) => (
              <tr key={s.id}>
                <td>{s.user.name}</td>
                <td>{s.user.email}</td>
                <td>{s.user.role}</td>
                <td>{s.user.active ? "Aktif" : "Nonaktif"}</td>
                <td>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setEditing(s);
                      setIds(s.services.map((item) => item.serviceId));
                      setActive(s.user.active);
                      setHours(s.workingHours);
                      setMessage("");
                    }}
                  >
                    Atur staf
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <form
          className="form subsection"
          onSubmit={async (event) => {
            event.preventDefault();
            setMessage("");
            try {
              await saveStaff(editing.id, {
                active,
                serviceIds: ids,
                hours,
              });
              setMessage("Staf disimpan.");
              router.refresh();
            } catch (error) {
              setMessage(error instanceof Error ? error.message : "Gagal menyimpan staf.");
            }
          }}
        >
          <h2>Atur {editing.user.name}</h2>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={active}
              onChange={(event) => setActive(event.target.checked)}
            />
            Akun aktif
          </label>
          <fieldset>
            <legend>Layanan yang dapat ditangani</legend>
            {services.map((s) => (
              <label className="checkbox-label" key={s.id}>
                <input
                  type="checkbox"
                  checked={ids.includes(s.id)}
                  onChange={(event) =>
                    setIds(event.target.checked ? [...ids, s.id] : ids.filter((id) => id !== s.id))
                  }
                />
                {s.name}
              </label>
            ))}
          </fieldset>
          <fieldset>
            <legend>Hari dan jam kerja (WIB)</legend>
            {days.map((day, weekday) => {
              const hour = hours.find((hour) => hour.weekday === weekday);
              return (
                <fieldset key={day}>
                  <legend>{day}</legend>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      checked={!!hour}
                      onChange={(event) =>
                        setHours(
                          event.target.checked
                            ? [...hours, { weekday, opens: 540, closes: 1080 }]
                            : hours.filter((hour) => hour.weekday !== weekday),
                        )
                      }
                    />
                    Bertugas
                  </label>
                  {hour && (
                    <div className="two-columns">
                      {(["opens", "closes"] as const).map((field) => (
                        <label key={field}>
                          {field === "opens" ? "Mulai" : "Selesai"}
                          <input
                            type="time"
                            required
                            value={asTime(hour[field])}
                            onChange={(event) =>
                              setHours(
                                hours.map((item) =>
                                  item.weekday === weekday
                                    ? { ...item, [field]: asMinute(event.target.value) }
                                    : item,
                                ),
                              )
                            }
                          />
                        </label>
                      ))}
                    </div>
                  )}
                </fieldset>
              );
            })}
          </fieldset>
          <p className="small muted">
            Atur jam masing-masing hari. Jadwal baru harus tetap mengakomodasi reservasi yang sudah
            dikonfirmasi.
          </p>
          <Button>Simpan staf</Button>
          <Button variant="outline" type="button" onClick={() => setEditing(null)}>
            Tutup
          </Button>
          {message && <p role="status">{message}</p>}
        </form>
      )}
    </>
  );
}
