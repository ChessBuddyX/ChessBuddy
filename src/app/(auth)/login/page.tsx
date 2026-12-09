import type { Metadata } from "next";

import AuthForm from "@/app/components/auth/AuthForm";
import AuthLayout from "@/app/components/auth/AuthLayout";

export const metadata: Metadata = {
    title: "Log in",
    description: "Log in to your Chessmind account.",
};

export default function LoginPage() {
    return (
        <AuthLayout mode="login">
            <AuthForm mode="login" />
        </AuthLayout>
    );
}