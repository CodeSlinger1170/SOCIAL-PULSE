import { redirect } from "next/navigation";
import { hasUser } from "@/lib/auth";
import { AuthForm } from "@/components/AuthForm";

export const dynamic = "force-dynamic";

export default function SetupPage() {
  if (hasUser()) redirect("/login");
  return <AuthForm mode="setup" />;
}
