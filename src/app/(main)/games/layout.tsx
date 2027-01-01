import type { ReactNode } from "react";

export const metadata = {
  title: { default: "Games", template: "%s | ChessBuddy" },
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
