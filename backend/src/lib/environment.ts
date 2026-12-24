/**
 * Database ini berisi data contoh? Bawaannya ya, supaya label "data contoh" dan pengaman WhatsApp
 * hanya hilang bila sengaja diisi DEMO_DATA=false, yaitu di database salon sungguhan.
 */
export function demoData() {
  return process.env.DEMO_DATA?.trim().toLowerCase() !== "false";
}
