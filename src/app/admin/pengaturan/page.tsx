import { requireActor } from "@/server/auth";
import { getSettings } from "@/server/services/settings";
import { getCatalog } from "@/server/services/catalog";
import { listAuditLog } from "@/server/services/audit";
import { SettingsManager } from "@/features/settings/settings-manager";
import { tanggal } from "@/lib/format";
export default async function Page() {
  const user = await requireActor();
  const [{ settings, hours }, catalog, audits] = await Promise.all([
    getSettings(user),
    getCatalog(user),
    listAuditLog(user),
  ]);
  return (
    <>
      <SettingsManager settings={settings} initialHours={hours} tiers={catalog.tiers} />
      <section className="subsection">
        <h2>Jejak audit terbaru</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Pelaku</th>
                <th>Perubahan</th>
                <th>Referensi</th>
              </tr>
            </thead>
            <tbody>
              {audits.map((a) => (
                <tr key={a.id}>
                  <td>{tanggal(a.createdAt)}</td>
                  <td>{a.actor.name}</td>
                  <td>{a.action}</td>
                  <td>{a.entityId}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!audits.length && <p>Belum ada perubahan yang tercatat.</p>}
      </section>
    </>
  );
}
