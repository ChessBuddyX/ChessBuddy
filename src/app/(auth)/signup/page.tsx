import type { Metadata } from "next";

import AuthLayout from "@/app/components/auth/AuthLayout";
import AuthForm from "@/app/components/auth/AuthForm";

export const metadata: Metadata = {
    title: "Create account",
    description: "Create your Chessmind account and start learning chess.",
};

export default function SignupPage() {
    return (
        <AuthLayout mode="signup">
            <AuthForm mode="signup" />
        </AuthLayout>
    );
}