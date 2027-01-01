import type { Metadata } from "next";

import AuthLayout from "@/app/components/auth/AuthLayout";
import AuthPageForm from "@/app/components/auth/AuthPageForm";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create your ChessBuddy account and start learning chess.",
};

export default function SignupPage({ searchParams }: PageProps<"/signup">) {
  return (
    <AuthLayout>
      <AuthPageForm mode="signup" searchParams={searchParams} />
    </AuthLayout>
  );
}
