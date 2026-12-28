import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const envFile = fileURLToPath(new URL("../../.env", import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const optionalNonEmpty = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === "" ? undefined : value,
  z.string().min(1).optional(),
);

const optionalUrl = z.preprocess(
  (value) =>
    typeof value === "string" && value.trim() === "" ? undefined : value,
  z.string().url().optional(),
);

const rawEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().url(),
  API_URL: optionalUrl,
  BETTER_AUTH_URL: optionalUrl,
  AUTH_SESSION_SECRET: optionalNonEmpty,
  BETTER_AUTH_SECRET: optionalNonEmpty,
  SESSION_TTL_DAYS: z.coerce.number().int().positive().default(7),
  WEB_URL: z.string().url(),
  COOKIE_DOMAIN: optionalNonEmpty,
  KAEL_ISSUER_URL: optionalUrl,
  KAEL_CLIENT_ID: optionalNonEmpty,
  KAEL_CLIENT_SECRET: optionalNonEmpty,
  RESEND_API_KEY: optionalNonEmpty,
  RESEND_FROM_EMAIL: optionalNonEmpty,
});

const parsed = rawEnvSchema.parse(process.env);

const apiUrl = parsed.API_URL ?? parsed.BETTER_AUTH_URL;
if (!apiUrl) {
  throw new Error("API_URL must be configured");
}

const sessionSecret = parsed.AUTH_SESSION_SECRET ?? parsed.BETTER_AUTH_SECRET;
if (!sessionSecret || sessionSecret.length < 32) {
  throw new Error("AUTH_SESSION_SECRET must be at least 32 characters");
}

export const env = {
  NODE_ENV: parsed.NODE_ENV,
  PORT: parsed.PORT,
  DATABASE_URL: parsed.DATABASE_URL,
  API_URL: apiUrl.replace(/\/$/, ""),
  AUTH_SESSION_SECRET: sessionSecret,
  SESSION_TTL_DAYS: parsed.SESSION_TTL_DAYS,
  WEB_URL: parsed.WEB_URL.replace(/\/$/, ""),
  COOKIE_DOMAIN: parsed.COOKIE_DOMAIN,
  KAEL_ISSUER_URL: parsed.KAEL_ISSUER_URL?.replace(/\/$/, ""),
  KAEL_CLIENT_ID: parsed.KAEL_CLIENT_ID,
  KAEL_CLIENT_SECRET: parsed.KAEL_CLIENT_SECRET,
  RESEND_API_KEY: parsed.RESEND_API_KEY,
  RESEND_FROM_EMAIL: parsed.RESEND_FROM_EMAIL,
};
