import { Suspense } from "react";
import AuthForm from "./AuthForm";

type Props = {
  mode: "login" | "signup";
  searchParams: PageProps<"/login" | "/signup">["searchParams"];
};

async function ResolvedForm({ mode, searchParams }: Props) {
  const { google } = await searchParams;
  return <AuthForm mode={mode} google={typeof google === "string" ? google : undefined} />;
}

export default function AuthPageForm(props: Props) {
  return (
    <Suspense fallback={<div role="status" className="py-8 text-center">Loading form…</div>}>
      <ResolvedForm {...props} />
    </Suspense>
  );
}
