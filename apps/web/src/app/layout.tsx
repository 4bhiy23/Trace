import type { Metadata, Viewport } from "next";
import {
  Archivo_Black,
  Inter,
  Inter_Tight,
  JetBrains_Mono,
  Playfair_Display,
} from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { QueryProvider } from "@/components/providers/query-provider";
import { PaperBorderEngine } from "@/components/providers/paper-border-engine";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const interTight = Inter_Tight({
  variable: "--font-display",
  subsets: ["latin"],
});

const playfairDisplay = Playfair_Display({
  variable: "--font-serif",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
});

const archivoBlack = Archivo_Black({
  variable: "--font-logo",
  weight: "400",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "Trace - Collaborative Canvas",
  description:
    "Real-time collaborative canvas and whiteboard for creative teams.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={cn(
        "h-full",
        "antialiased",
        inter.variable,
        interTight.variable,
        playfairDisplay.variable,
        jetbrainsMono.variable,
        archivoBlack.variable,
        "font-sans",
      )}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const storedTheme =
                  localStorage.getItem('trace-theme') ||
                  localStorage.getItem('theme');
                const prefersDark =
                  window.matchMedia &&
                  window.matchMedia('(prefers-color-scheme: dark)').matches;
                const isDark =
                  storedTheme === 'dark' || (!storedTheme && prefersDark);
                if (isDark) {
                  document.documentElement.classList.add('dark');
                  document.documentElement.style.colorScheme = 'dark';
                } else {
                  document.documentElement.classList.remove('dark');
                  document.documentElement.style.colorScheme = 'light';
                }
              } catch (_) {}
            `,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col font-sans bg-[var(--background)] text-[var(--foreground)] relative z-[2]">
        <PaperBorderEngine />
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
