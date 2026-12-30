import AuthLayout from "@/app/components/auth/AuthLayout";
import AuthForm from "@/app/components/auth/AuthForm";

export const metadata = { title: "Reset password" };

export default function Page() {
  return <AuthLayout mode="login"><AuthForm mode="reset" /></AuthLayout>;
}
