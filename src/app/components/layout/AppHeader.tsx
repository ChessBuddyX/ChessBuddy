
"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

const navigation = [
  { label: "Play", href: "/#play" },
  { label: "Learn", href: "/#learn" },
  { label: "Analysis", href: "/analysis" },
];

export default function AppHeader() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const closeMenu = () => {
    setIsMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-surface/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center justify-between px-4 sm:px-6 lg:px-8">

        {/* Logo and branding */}
        <Link
          href="/"
          onClick={closeMenu}
          className="flex shrink-0 items-center gap-2.5"
          aria-label="ChessBuddy home"
        >
          <div className="flex size-9 items-center justify-center rounded-xl bg-primary-foreground text-primary-foreground">
            <Image
              src="/favicon.svg"
              alt=""
              width={28}
              height={28}
              className="size-10"
            />
          </div>

          <span className="text-xl font-bold tracking-tight text-foreground">
            ChessBuddy
          </span>
        </Link>

        {/* Desktop navigation */}
        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-8 md:flex"
        >
          {navigation.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="text-sm font-medium text-muted transition-colors hover:text-primary"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Desktop action */}
        <div className="hidden items-center md:flex">
          <Link
            href="/#play"
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            Start Playing
          </Link>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setIsMenuOpen((prev) => !prev)}
          className="flex size-10 items-center justify-center rounded-lg border border-border text-foreground transition-colors hover:bg-background md:hidden"
          aria-label={isMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={isMenuOpen}
          aria-controls="mobile-navigation"
        >
          {isMenuOpen ? (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="size-5"
              aria-hidden="true"
            >
              <path d="m18 6-12 12M6 6l12 12" />
            </svg>
          ) : (
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="size-5"
              aria-hidden="true"
            >
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>
      </div>

      {/* Mobile navigation */}
        <nav
          hidden={!isMenuOpen}
          inert={!isMenuOpen}
          id="mobile-navigation"
          aria-label="Mobile navigation"
          className="origin-disclosure origin-top-right border-t border-border bg-surface px-4 py-4 md:hidden sm:px-6"
        >
          <div className="mx-auto flex max-w-[1600px] flex-col gap-1">
            {navigation.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                onClick={closeMenu}
                className="rounded-lg px-3 py-3 text-sm font-medium text-foreground transition-colors hover:bg-background hover:text-primary"
              >
                {item.label}
              </Link>
            ))}

            <Link
              href="/#play"
              onClick={closeMenu}
              className="mt-2 rounded-lg bg-primary px-4 py-3 text-center text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Start Playing
            </Link>
          </div>
        </nav>
    </header>
  );
}
