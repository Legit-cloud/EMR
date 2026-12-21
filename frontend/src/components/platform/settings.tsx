"use client";

import { useQuery } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";

import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Loading } from "@/components/ui/skeleton";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { api, apiError } from "@/lib/api";
import {
  formatDate,
  useChangePassword,
  useCountries,
  useSaveSettings,
  useSettings,
} from "@/lib/platform";

import { Initials, PageHeader } from "./parts";
import { MySignIns } from "./sign-ins";
import { TeamPanel } from "./team";

type Values = {
  support_email: string;
  default_country: string;
  default_trial_days: number;
  self_signup_open: boolean;
};

function SettingsForm({ initial, updatedAt }: { initial: Values; updatedAt: string | null }) {
  const toast = useToast();
  const save = useSaveSettings();
  const countries = useCountries();
  const [form, setForm] = useState({ ...initial, trial: String(initial.default_trial_days) });
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    const days = Number(form.trial);
    if (!Number.isInteger(days) || days < 0 || days > 90) {
      setProblem("A trial runs from 0 to 90 whole days.");
      return;
    }
    try {
      await save.mutateAsync({
        support_email: form.support_email,
        default_country: form.default_country,
        default_trial_days: days,
        self_signup_open: form.self_signup_open,
      });
      toast({ title: "Settings saved", tone: "success" });
    } catch (error) {
      setProblem(apiError(error).message);
    }
  }

  return (
    <Card title="Platform settings">
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        {problem && <Banner tone="danger" live title={problem} />}
        <Input
          label="Support email"
          type="email"
          hint="The address your team uses for customer support. Shown to hospital staff on their Support page."
          optional
          value={form.support_email}
          onChange={(e) => setForm({ ...form, support_email: e.target.value })}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Default country for new hospitals"
            value={form.default_country}
            onValueChange={(default_country) => setForm({ ...form, default_country })}
            options={(countries.data ?? []).map((c) => ({
              value: c.code,
              label: `${c.name} (${c.currency})`,
            }))}
          />
          <Input
            label="Trial length in days"
            hint="Used when a trial has no end date. 0 to 90."
            inputMode="numeric"
            value={form.trial}
            onChange={(e) => setForm({ ...form, trial: e.target.value })}
          />
        </div>
        <div className="border-line rounded-control flex items-start gap-3 border p-4">
          <input
            id="self-signup"
            type="checkbox"
            className="mt-1 size-4"
            checked={form.self_signup_open}
            onChange={(e) => setForm({ ...form, self_signup_open: e.target.checked })}
          />
          <label htmlFor="self-signup" className="flex cursor-pointer flex-col">
            <span className="text-body text-ink-900 font-semibold">
              Hospitals can sign themselves up
            </span>
            <span className="text-small text-ink-600">
              Turn this off to take new sign-ups by invitation only. Hospitals already on the
              platform are not affected.
            </span>
          </label>
        </div>
        <div className="flex items-center gap-3">
          <Button type="submit" loading={save.isPending}>
            Save settings
          </Button>
          {updatedAt && (
            <span className="text-small text-ink-500">Last saved {formatDate(updatedAt)}</span>
          )}
        </div>
      </form>
    </Card>
  );
}

const EMPTY = { current: "", next: "", again: "", code: "" };

function PasswordForm() {
  const toast = useToast();
  const change = useChangePassword();
  const [form, setForm] = useState(EMPTY);
  const [problem, setProblem] = useState<string | null>(null);
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    if (form.next !== form.again) {
      setProblem("The new password and its repeat do not match.");
      return;
    }
    try {
      await change.mutateAsync({
        current_password: form.current,
        new_password: form.next,
        otp_token: form.code,
      });
      setForm(EMPTY);
      toast({
        title: "Password changed",
        description: "Your other sessions were signed out.",
        tone: "success",
      });
    } catch (error) {
      setProblem(apiError(error).message);
      setForm((f) => ({ ...f, code: "" }));
    }
  }

  return (
    <Card title="Change your password">
      <form noValidate onSubmit={submit} className="flex max-w-xl flex-col gap-4">
        {problem && <Banner tone="danger" live title={problem} />}
        <Input
          label="Current password"
          type="password"
          autoComplete="current-password"
          value={form.current}
          onChange={set("current")}
        />
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          hint="At least 12 characters. Not one you use anywhere else."
          value={form.next}
          onChange={set("next")}
        />
        <Input
          label="Repeat the new password"
          type="password"
          autoComplete="new-password"
          value={form.again}
          onChange={set("again")}
        />
        <Input
          label="Authenticator code"
          hint="The 6-digit code from your authenticator app, or a recovery code. It is needed every time you change your password."
          inputMode="numeric"
          autoComplete="one-time-code"
          value={form.code}
          onChange={set("code")}
        />
        <div>
          <Button
            type="submit"
            loading={change.isPending}
            disabled={!form.current || !form.next || !form.again || !form.code}
          >
            Change password
          </Button>
        </div>
      </form>
    </Card>
  );
}

function Account() {
  const me = useQuery({
    queryKey: ["me"],
    queryFn: async () => {
      const { data, response } = await api.GET("/api/accounts/auth/me/");
      return response.ok && data ? data : null;
    },
    staleTime: 5 * 60_000,
  });
  if (!me.data) return null;
  const fullName = [me.data.first_name, me.data.last_name].filter(Boolean).join(" ");
  return (
    <Card title="My account">
      <div className="flex items-center gap-4">
        <Initials name={fullName || me.data.username} size={56} />
        <div className="flex min-w-0 flex-col">
          <span className="text-card-title text-ink-900">{fullName || me.data.username}</span>
          <span className="text-body-regular text-ink-600 break-all">
            {me.data.email || "No email on file"}
          </span>
        </div>
      </div>
      <dl className="text-body grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
        <dt className="text-ink-500">Username</dt>
        <dd className="text-ink-900">{me.data.username}</dd>
        <dt className="text-ink-500">Role</dt>
        <dd className="text-ink-900">Platform super admin</dd>
        <dt className="text-ink-500">Authenticator</dt>
        <dd className="text-ink-900">{me.data.mfa_enabled ? "Set up" : "Not set up"}</dd>
      </dl>
    </Card>
  );
}

export function SettingsScreen() {
  const settings = useSettings();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Admin"
        title="Settings"
        description="How the platform behaves for new customers, your own sign-in and who is on the team. Changing a setting asks for your authenticator code again."
      />
      <Tabs
        label="Settings"
        defaultValue="platform"
        items={[
          {
            value: "platform",
            label: "Platform",
            content: settings.isError ? (
              <Banner tone="danger" title="The settings could not be loaded. Try again." />
            ) : !settings.data ? (
              <Loading label="Loading settings">{null}</Loading>
            ) : (
              <SettingsForm
                key={settings.data.updated_at ?? "new"}
                initial={settings.data}
                updatedAt={settings.data.updated_at ?? null}
              />
            ),
          },
          { value: "account", label: "My account", content: <Account /> },
          {
            value: "security",
            label: "Password and security",
            content: (
              <div className="flex flex-col gap-5">
                <PasswordForm />
                <MySignIns />
              </div>
            ),
          },
          { value: "team", label: "Team", content: <TeamPanel /> },
        ]}
      />
    </div>
  );
}
