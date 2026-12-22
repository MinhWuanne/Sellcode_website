import dotenv from "dotenv";
import { resolve } from "node:path";

dotenv.config({ path: resolve(process.cwd(), "../../.env") });
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import helmet from "helmet";
import { Prisma } from "@prisma/client";
import { catalogRouter } from "./catalog.routes.js";
import { adminAuthRouter } from "./admin-auth.routes.js";
import { adminCatalogRouter } from "./admin-catalog.routes.js";

const app = express();
const port = Number(process.env.PORT ?? 4000);
const allowedOrigins = (process.env.CORS_ORIGINS ?? "http://localhost:5173,http://localhost:5174")
  .split(",").map((origin) => origin.trim()).filter(Boolean);

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed by CORS"));
  },
  credentials: true
}));
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_request, response) => {
  response.json({ ok: true, service: "sellcode-api", environment: process.env.NODE_ENV ?? "development" });
});
app.use("/api/catalog", catalogRouter);
app.use("/api/admin/auth", adminAuthRouter);
app.use("/api/admin/catalog", adminCatalogRouter);

const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    response.status(503).json({ error: { code: "DATABASE_ERROR", message: "Catalog data is temporarily unavailable" } });
    return;
  }
  console.error("API request failed:", error);
  response.status(500).json({ error: { code: "INTERNAL_ERROR", message: "An unexpected server error occurred" } });
};
app.use(errorHandler);
app.use((_request, response) => {
  response.status(404).json({ error: { code: "NOT_FOUND", message: "API route not found" } });
});

app.listen(port, "0.0.0.0", () => {
  console.log(`Sellcode API listening on http://localhost:${port}`);
});
