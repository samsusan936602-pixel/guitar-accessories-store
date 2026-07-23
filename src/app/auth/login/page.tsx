"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { LoginForm } from "@/components/forms/LoginForm";
import { showToast } from "@/components/ui/Toast";

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();

  const handleSubmit = async (email: string, password: string) => {
    await login(email, password);
    showToast("Welcome back!", "success");
    router.push("/");
  };

  return (
    <>
      <h1 className="text-2xl font-bold text-gray-900">Sign In</h1>
      <p className="mt-2 text-sm text-gray-600">
        Don&apos;t have an account?{" "}
        <Link href="/auth/register" className="font-medium text-indigo-600 hover:text-indigo-500">
          Create one
        </Link>
      </p>
      <div className="mt-6">
        <LoginForm onSubmit={handleSubmit} />
      </div>
    </>
  );
}
