import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getSessionCookie } from "@/modules/auth/session-cookie";
import { LandingPage } from "@/modules/landing/LandingPage";

export const metadata: Metadata = {
  title: "Trace — Collaborative Technical Docs & System Diagrams",
  description:
    "Write DSL source and edit rendered diagrams side by side across Markdown, UML, Flowcharts, Architecture, and DBML.",
};

export default async function HomePage() {
  const cookieStore = await cookies();
  const isAuthenticated = Boolean(getSessionCookie(cookieStore));

  return <LandingPage isAuthenticated={isAuthenticated} />;
}
