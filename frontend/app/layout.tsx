import type { Metadata, Viewport } from "next";
import { Geologica, JetBrains_Mono } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { AuthProvider } from "@/lib/auth";
import { I18nProvider } from "@/lib/i18n";
import "./globals.css";

// Both fonts include the Cyrillic glyphs used by Russian and Kazakh (ә ғ қ ң ө ұ ү һ і).
// Geologica has a "sharpness" axis; headings use a little of it for an instrument-panel edge.
const sans = Geologica({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  axes: ["SHRP"],
  variable: "--font-sans",
});
const mono = JetBrains_Mono({
  subsets: ["latin", "cyrillic"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "NFC Pass",
  description: "Register NFC cards, check access by UID and keep an access log.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#18191b",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <I18nProvider>
          <AuthProvider>
            <AppShell>{children}</AppShell>
          </AuthProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
