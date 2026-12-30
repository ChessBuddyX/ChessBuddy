import type { Metadata } from "next";
import { Geist, Geist_Mono, Montserrat } from "next/font/google";
import type { ReactNode } from "react";
import Providers from "./providers";
import { themeKey } from "./themes";

import "./globals.css";
import "./neumorphism.css";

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

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html
      suppressHydrationWarning
      lang="en"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} ${montserrat.variable} h-full antialiased`}
    >
      <head>
        {/* Restore the palette before first paint, including on cached routes. */}
        <script dangerouslySetInnerHTML={{ __html: `
          try {
            const simulation = document.cookie.split("; ").find(pair => pair.startsWith("cb-simulation="))?.split("=")[1];
            const saved = JSON.parse(localStorage.getItem((simulation ? "simulation." + simulation + "." : "") + "${themeKey}"));
            if (saved?.name) document.documentElement.dataset.theme = saved.name;
          } catch {}
        ` }} />
      </head>
      <body className="min-h-screen flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
