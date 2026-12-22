import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const envFile = fileURLToPath(new URL("../../.env", import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("DATABASE_URL is required to run database migrations.");
  process.exit(1);
}

const migrationsFolder = fileURLToPath(
  new URL("../../drizzle", import.meta.url),
);

const client = postgres(databaseUrl, { max: 1 });

try {
  console.log("Applying Drizzle migrations...");
  await migrate(drizzle(client), { migrationsFolder });
  console.log("Drizzle migrations applied successfully.");
} finally {
  await client.end({ timeout: 5 });
}
