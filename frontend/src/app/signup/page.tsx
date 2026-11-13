"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { AUTH_LINK, AuthLayout } from "@/components/auth/auth-layout";
import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, apiError, ensureCsrfCookie } from "@/lib/api";

/** Opens a new clinic with the sender as its administrator, then goes to the dashboard. */
export default function SignUpPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [clinicName, setClinicName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setFieldErrors({});
    await ensureCsrfCookie();
    const { data, error: failure } = await api.POST("/api/accounts/auth/signup/", {
      body: { clinic_name: clinicName, email, password, mode: "session" },
    });
    setBusy(false);
    if (failure) {
      const problem = apiError(failure);
      const details = (problem.details ?? {}) as Record<string, string[] | undefined>;
      if (problem.code === "validation_error") {
        setFieldErrors({
          ...(details.email && { email: details.email.join(" ") }),
          ...(details.password && { password: details.password.join(" ") }),
          ...(details.clinic_name && { clinic_name: details.clinic_name.join(" ") }),
        });
        setError("Check the highlighted fields.");
      } else if (problem.code === "email_taken") {
        setFieldErrors({ email: "An account with this email already exists." });
      } else if (problem.code === "signup_closed") {
        setError("Signing up is not open. Ask your administrator for an account.");
      } else if (problem.code === "throttled") {
        setError("Too many attempts. Wait a minute and try again.");
      } else {
        setError(problem.message);
      }
      return;
    }
    queryClient.clear();
    // With emailed codes switched on the account exists but is not signed in yet.
    router.replace(data?.signed_in ? "/dashboard" : "/login");
  }

  return (
    <AuthLayout
      title="Create your clinic account"
      intro="Set up a clinic and its first administrator account with your email and a password."
      footer={
        <Link href="/login" className={AUTH_LINK}>
          Already have an account? Sign in
        </Link>
      }
    >
      {error && <Banner tone="danger" live title={error} />}
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Input
          label="Clinic name"
          name="clinic_name"
          autoComplete="organization"
          required
          value={clinicName}
          error={fieldErrors.clinic_name}
          onChange={(e) => setClinicName(e.target.value)}
        />
        <Input
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          error={fieldErrors.email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          hint="At least 12 characters."
          value={password}
          error={fieldErrors.password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Button type="submit" loading={busy}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
