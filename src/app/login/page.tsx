import { Suspense } from "react";
import { getRuntimeMode } from "@/lib/supabase/config";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  const mode = getRuntimeMode();

  return (
    <Suspense fallback={<div className="login">Memuat halaman login...</div>}>
      <LoginForm mode={mode} />
    </Suspense>
  );
}
