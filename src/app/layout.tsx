import type { Metadata } from "next";
import { Geist, Geist_Mono, Montserrat } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import { cookies } from "next/headers";
import { simulationCookie } from "@/lib/developer";
import { guestCookie } from "@/lib/guest";
import { GuestProvider } from "./components/guest/GuestProvider";
import Providers from "./providers";
import { defaultTheme } from "./themes";
import { themeBootstrap } from "./themeBootstrap";

import "./globals.css";
import "./neumorphism.css";
import "./components/OriginMenu.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});
export const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-montserrat",
});
export const metadata: Metadata = {
  title: {
    default: "ChessBuddy | Chess Coach",
    template: "%s | ChessBuddy",
  },
  description:
    "Improve your chess with interactive games, move analysis, and personalized chess coaching.",
};

async function Session({ children }: { children: ReactNode }) {
  const jar = await cookies();
  const guest = jar.get(guestCookie)?.value === "1";
  return <GuestProvider initialGuest={guest} simulation={jar.has(simulationCookie)}><Providers>{children}</Providers></GuestProvider>;
}

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html
      suppressHydrationWarning
      lang="en"
      data-theme={defaultTheme.name}
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} ${montserrat.variable} h-full antialiased`}
    >
      <head>
        {/* Restore the palette before first paint, including on cached routes. */}
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body className="min-h-screen flex flex-col">
        <Suspense fallback={<div className="cb-loading" role="status">Loading ChessBuddy…</div>}>
          <Session>{children}</Session>
        </Suspense>
      </body>
    </html>
  );
}
