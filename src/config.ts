import dotenv from "dotenv";

dotenv.config();

const toNumber = (value: string | undefined, fallback: number) => {
  if (!value) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

export const config = {
  port: toNumber(process.env.PORT, 3000),
  adminWebhookUrl: process.env.ADMIN_WEBHOOK_URL || "",
  webhookToken: process.env.WEBHOOK_TOKEN || "shared-secret-change-me",
  /** If set, inbound webhook must send exactly this `Authorization` header (e.g. `Bearer <jwt>`). */
  webhookExpectedAuthorization: (process.env.WEBHOOK_EXPECTED_AUTHORIZATION || "").trim(),
  webhookTickSeconds: toNumber(process.env.WEBHOOK_TICK_SECONDS, 1),
  mockEnv: (process.env.MOCK_ENV === "prod" ? "prod" : "dev") as "dev" | "prod",
};

export const TOKEN_PREFIX = "eyJhbGciOiJFUzI1NiJ9.";
