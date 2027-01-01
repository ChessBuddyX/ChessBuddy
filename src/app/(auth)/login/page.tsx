import type { Metadata } from "next";

import AuthPageForm from "@/app/components/auth/AuthPageForm";
import AuthLayout from "@/app/components/auth/AuthLayout";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to your ChessBuddy account.",
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AuthLayout>
      <AuthPageForm mode="login" searchParams={searchParams} />
    </AuthLayout>
  );
}
