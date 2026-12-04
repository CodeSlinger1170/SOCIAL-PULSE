import { redirect } from "next/navigation";
import { hasUser } from "@/lib/auth";
import { AuthForm } from "@/components/AuthForm";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  if (!hasUser()) redirect("/setup");
  return <AuthForm mode="login" />;
}
