import "dotenv/config";
import { createApp } from "./app.js";
import { db } from "./db.js";

const port = Number(process.env.PORT ?? 8080);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("PORT tidak valid.");
const server = createApp().listen(port, process.env.HOST ?? "127.0.0.1", () => {
  console.log(`Backend Express berjalan pada port ${port}`);
});
server.requestTimeout = 30000;
server.headersTimeout = 10000;

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    const timeout = setTimeout(() => process.exit(1), 10000);
    timeout.unref();
    server.close(() => {
      void db.$disconnect().finally(() => process.exit(0));
    });
  });
}
