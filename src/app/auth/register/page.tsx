"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { RegisterForm } from "@/components/forms/RegisterForm";
import { showToast } from "@/components/ui/Toast";

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();

  const handleSubmit = async (email: string, password: string, name: string) => {
    await register(email, password, name);
    showToast("Account created!", "success");
    router.push("/");
  };

  return (
    <>
      <h1 className="text-2xl font-bold text-gray-900">Create Account</h1>
      <p className="mt-2 text-sm text-gray-600">
        Already have an account?{" "}
        <Link href="/auth/login" className="font-medium text-indigo-600 hover:text-indigo-500">
          Sign in
        </Link>
      </p>
      <div className="mt-6">
        <RegisterForm onSubmit={handleSubmit} />
      </div>
    </>
  );
}
