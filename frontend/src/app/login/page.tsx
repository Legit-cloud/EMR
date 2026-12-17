"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";

import { AUTH_LINK, AuthLayout } from "@/components/auth/auth-layout";
import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, apiError, ensureCsrfCookie } from "@/lib/api";
import { safeNext } from "@/lib/safe-next";

/** Why the user is back at sign-in, set by the app when it signs them out. */
const REASONS: Record<string, string> = {
  idle: "You were signed out after 15 minutes without activity.",
  expired: "Your session has ended. Sign in again to continue.",
  reset: "Your password has been changed. Sign in with the new one.",
  created: "Your account is ready. Sign in to set up your authenticator.",
};

type Step = "password" | "code" | "setup" | "recovery";
type Setup = { secret: string; qr: string };

const text = (value: unknown) => (typeof value === "string" ? value : "");

function LoginForm() {
  const router = useRouter();
  const search = useSearchParams();
  const queryClient = useQueryClient();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<Step>("password");
  const [setup, setSetup] = useState<Setup | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const otpRef = useRef<HTMLInputElement>(null);
  const notice = REASONS[search.get("reason") ?? ""];

  useEffect(() => {
    if (step === "code" || step === "setup") otpRef.current?.focus();
  }, [step]);

  function finish() {
    // Drop anything cached while signed out, such as the "no session" answer.
    queryClient.clear();
    router.replace(safeNext(search.get("next")));
  }

  /** The password goes first on its own; the code follows, with the password sent again. */
  async function submit(event?: FormEvent) {
    event?.preventDefault();
    setBusy(true);
    setError(null);
    await ensureCsrfCookie();
    const { data, error: failure } = await api.POST("/api/accounts/auth/login/", {
      body: {
        username,
        password,
        otp_token: step === "code" || step === "setup" ? otp : undefined,
        mode: "session",
      },
    });
    setBusy(false);
    if (failure) {
      const problem = apiError(failure);
      if (problem.code === "mfa_required") {
        setStep("code");
        return;
      }
      if (problem.code === "mfa_setup_required") {
        setSetup({ secret: text(problem.details.secret), qr: text(problem.details.qr) });
        setStep("setup");
        return;
      }
      if (problem.code === "invalid_otp") {
        setError("That code is not valid. Check the app and try again.");
        setOtp("");
        otpRef.current?.focus();
        return;
      }
      setError(
        problem.code === "throttled"
          ? "Too many attempts. Wait a minute and try again."
          : "The email address or password is not correct.",
      );
      setStep("password");
      return;
    }
    if (data?.recovery_codes?.length) {
      // First sign-in: the recovery codes are shown once, before the app opens.
      setRecoveryCodes(data.recovery_codes);
      setStep("recovery");
      return;
    }
    finish();
  }

  function startOver() {
    setStep("password");
    setOtp("");
    setPassword("");
    setSetup(null);
    setError(null);
  }

  async function copyCodes() {
    await navigator.clipboard?.writeText(recoveryCodes.join("\n"));
    setCopied(true);
  }

  const heading: Record<Step, string> = {
    password: "Sign in",
    code: "Enter your code",
    setup: "Set up your authenticator",
    recovery: "Save your recovery codes",
  };

  const intro: Record<Step, React.ReactNode> = {
    password: "Sign in with your email address and password.",
    code: (
      <>
        Open your authenticator app and enter the 6-digit code for{" "}
        <strong className="text-ink-900">{username}</strong>. Lost your phone? Enter one of your
        recovery codes instead.
      </>
    ),
    setup: (
      <>
        Your account needs an authenticator app, such as Google Authenticator. Scan the picture with
        the app, then enter the 6-digit code it shows.
      </>
    ),
    recovery: (
      <>
        If you lose your phone, each of these codes lets you sign in once. They are shown only now,
        so keep them somewhere safe.
      </>
    ),
  };

  return (
    <AuthLayout
      title={heading[step]}
      intro={intro[step]}
      footer={
        step === "password" ? (
          <span className="flex flex-col items-start gap-2">
            <Link href="/forgot-password" className={AUTH_LINK}>
              Forgot your password?
            </Link>
            <Link href="/signup" className={AUTH_LINK}>
              New hospital or clinic? Create an account
            </Link>
          </span>
        ) : step === "recovery" ? null : (
          <button type="button" className={AUTH_LINK} onClick={startOver}>
            Use a different account
          </button>
        )
      }
    >
      {notice && !error && step === "password" && <Banner live>{notice}</Banner>}
      {error && <Banner tone="danger" live title={error} />}
      {step === "recovery" ? (
        <div className="flex flex-col gap-4">
          <ul
            aria-label="Recovery codes"
            className="border-line bg-surface rounded-control grid grid-cols-2 gap-2 border p-3 font-mono"
          >
            {recoveryCodes.map((code) => (
              <li key={code} className="text-ink-900">
                {code}
              </li>
            ))}
          </ul>
          <Button variant="outline" onClick={copyCodes}>
            {copied ? "Copied" : "Copy the codes"}
          </Button>
          <label className="text-body text-ink-900 flex items-start gap-2">
            <input
              type="checkbox"
              checked={saved}
              onChange={(event) => setSaved(event.target.checked)}
              className="mt-1"
            />
            I have saved these codes somewhere safe.
          </label>
          <Button disabled={!saved} onClick={finish}>
            Continue
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          {step === "password" ? (
            <>
              <Input
                label="Email address"
                name="username"
                inputMode="email"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
              <Input
                label="Password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </>
          ) : (
            <>
              {step === "setup" && setup && (
                <div className="flex flex-col items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={setup.qr}
                    alt="QR code to scan with your authenticator app"
                    width={200}
                    height={200}
                    className="rounded-control border-line border bg-white p-2"
                  />
                  <p className="text-small text-ink-600 text-center">
                    Cannot scan it? Enter this key in the app instead:{" "}
                    <code className="text-ink-900 font-mono break-all">{setup.secret}</code>
                  </p>
                </div>
              )}
              <Input
                ref={otpRef}
                label="Authenticator code"
                name="otp"
                autoComplete="one-time-code"
                maxLength={20}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/[^0-9a-zA-Z -]/g, ""))}
                className="tnum"
              />
            </>
          )}
          <Button type="submit" loading={busy}>
            {step === "password" ? "Continue" : "Verify and sign in"}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}

/** Sign-in: password first, then the code from the authenticator app (set up on first sign-in). */
export default function LoginPage() {
  // useSearchParams needs a Suspense boundary for the static build.
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
