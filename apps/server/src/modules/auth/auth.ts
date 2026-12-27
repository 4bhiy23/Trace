import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { db } from "../../db/client";
import * as schema from "../../db/schema";
import { env } from "../../config/env";
import { createDefaultWorkspace } from "../workspaces/workspace.service";

const isCrossOriginProduction =
  env.NODE_ENV === "production" &&
  new URL(env.WEB_URL).hostname !== new URL(env.BETTER_AUTH_URL).hostname;

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: [env.WEB_URL, "http://localhost:3000"],
  emailAndPassword: { enabled: true },
  advanced: env.COOKIE_DOMAIN
    ? {
        crossSubDomainCookies: {
          enabled: true,
          domain: env.COOKIE_DOMAIN,
        },
      }
    : isCrossOriginProduction
      ? {
          defaultCookieAttributes: {
            sameSite: "none",
            secure: true,
          },
        }
      : undefined,
  databaseHooks: {
    user: {
      create: {
        /** Creates the default workspace after a user account is created. */
        after: async (createdUser) => {
          await createDefaultWorkspace(createdUser.id, createdUser.name);
        },
      },
    },
  },
});
