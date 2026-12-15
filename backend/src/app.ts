import express from "express";
import swaggerUi from "swagger-ui-express";
import { db } from "./db.js";
import { errors, jsonBody, route, security } from "./http.js";
import { api } from "./routes.js";
import { openapi } from "./openapi.js";
import { jsonValue } from "./lib/rules.js";

export function createApp(origin = process.env.FRONTEND_URL ?? "http://localhost:5173") {
  const allowedOrigin = new URL(origin).origin;
  const app = express();
  app.set("json replacer", jsonValue);
  // Di belakang reverse proxy (Caddy di deploy/), IP asli dibaca dari X-Forwarded-For untuk rate limit.
  const trustProxy = process.env.TRUST_PROXY?.trim();
  if (trustProxy)
    app.set(
      "trust proxy",
      trustProxy === "true" ? true : /^\d+$/.test(trustProxy) ? Number(trustProxy) : trustProxy,
    );
  app.disable("x-powered-by");
  const localAdminUrl = process.env.LOCAL_ADMIN_URL?.trim();
  app.use(
    security(
      allowedOrigin,
      new URL(process.env.API_URL ?? "http://localhost:8080").origin,
      localAdminUrl ? new URL(localAdminUrl).origin : undefined,
    ),
  );
  app.use(jsonBody);
  app.get("/openapi.json", (_request, response) => response.json(openapi));
  app.use(
    "/docs",
    swaggerUi.serve,
    swaggerUi.setup(openapi, { swaggerOptions: { validatorUrl: null, withCredentials: true } }),
  );
  app.get("/healthz", (_request, response) => response.json({ status: "ok" }));
  app.get(
    "/readyz",
    route(async (_request, response) => {
      try {
        await db.$queryRaw`SELECT 1`;
        return { status: "ready" };
      } catch {
        response.status(503);
        return { message: "Database belum tersedia." };
      }
    }),
  );
  app.use("/api/v1", api);
  app.use((_request, response) =>
    response.status(404).json({ message: "Endpoint tidak ditemukan." }),
  );
  app.use(errors);
  return app;
}
