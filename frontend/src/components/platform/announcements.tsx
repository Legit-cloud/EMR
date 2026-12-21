"use client";

import { Megaphone } from "@phosphor-icons/react";
import { type FormEvent, useState } from "react";

import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Loading } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { apiError } from "@/lib/api";
import {
  type Announcement,
  formatDate,
  useAnnouncements,
  useCountries,
  useEndAnnouncement,
  usePublishAnnouncement,
} from "@/lib/platform";

import { PageHeader, Quiet } from "./parts";

const SEVERITIES = [
  { value: "info", label: "Information" },
  { value: "maintenance", label: "Planned maintenance" },
  { value: "warning", label: "Warning" },
];
const TONE = { info: "info", maintenance: "warning", warning: "danger" } as const;

function Compose() {
  const toast = useToast();
  const publish = usePublishAnnouncement();
  const countries = useCountries();
  const [form, setForm] = useState({
    title: "",
    body: "",
    severity: "info",
    country: "all",
    ends_at: "",
  });
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    try {
      await publish.mutateAsync({
        title: form.title.trim(),
        body: form.body.trim(),
        severity: form.severity as NonNullable<Announcement["severity"]>,
        country: form.country === "all" ? "" : form.country,
        ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
      });
      setForm({ title: "", body: "", severity: "info", country: "all", ends_at: "" });
      toast({
        title: "Announcement published",
        description: "Staff see it at the top of their screen.",
        tone: "success",
      });
    } catch (error) {
      setProblem(apiError(error).message);
    }
  }

  return (
    <Card title="New announcement">
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        {problem && <Banner tone="danger" live title={problem} />}
        <Input
          label="Title"
          maxLength={120}
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
        />
        <Textarea
          label="Message"
          rows={3}
          maxLength={600}
          hint="Plain words. Never put patient information here."
          value={form.body}
          onChange={(e) => setForm({ ...form, body: e.target.value })}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <Select
            label="Kind"
            value={form.severity}
            onValueChange={(severity) => setForm({ ...form, severity })}
            options={SEVERITIES}
          />
          <Select
            label="Who sees it"
            value={form.country}
            onValueChange={(country) => setForm({ ...form, country })}
            options={[
              { value: "all", label: "Every hospital" },
              ...(countries.data ?? []).map((c) => ({
                value: c.code,
                label: `Hospitals in ${c.name}`,
              })),
            ]}
          />
          <Input
            label="Hide after"
            type="datetime-local"
            optional
            value={form.ends_at}
            onChange={(e) => setForm({ ...form, ends_at: e.target.value })}
          />
        </div>
        {form.title && (
          <div className="flex flex-col gap-2">
            <span className="text-label-caps text-ink-500 uppercase">Preview</span>
            <Banner tone={TONE[form.severity as keyof typeof TONE]} title={form.title}>
              {form.body}
            </Banner>
          </div>
        )}
        <div>
          <Button
            type="submit"
            icon={Megaphone}
            loading={publish.isPending}
            disabled={!form.title.trim() || !form.body.trim()}
          >
            Publish
          </Button>
        </div>
      </form>
    </Card>
  );
}

function Row({ notice }: { notice: Announcement }) {
  const end = useEndAnnouncement();
  const toast = useToast();
  async function stop() {
    try {
      await end.mutateAsync(notice.id);
      toast({ title: "Announcement ended", tone: "success" });
    } catch (error) {
      toast({ title: apiError(error).message, tone: "error" });
    }
  }
  const state = notice.ended_at ? "Ended" : notice.live ? "Showing now" : "Scheduled or finished";
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 py-4 first:pt-0">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-body text-ink-900 font-semibold">{notice.title}</span>
        <p className="text-body-regular text-ink-600">{notice.body}</p>
        <span className="text-small text-ink-500">
          {state} · {notice.country || "All countries"} · from {formatDate(notice.starts_at)}
          {notice.ends_at ? ` until ${formatDate(notice.ends_at)}` : ""}
        </span>
      </div>
      {!notice.ended_at && (
        <Button
          variant="outline"
          loading={end.isPending}
          aria-label={`End ${notice.title}`}
          onClick={stop}
        >
          End now
        </Button>
      )}
    </li>
  );
}

export function AnnouncementsScreen() {
  const notices = useAnnouncements();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Operations"
        title="Announcements"
        description="Tell every hospital, or one country's hospitals, about maintenance or changes. A banner shows on every staff screen until it ends."
      />
      <Compose />
      <Card title="Published">
        {!notices.data ? (
          <Loading label="Loading announcements">{null}</Loading>
        ) : notices.data.length === 0 ? (
          <Quiet>Nothing published yet.</Quiet>
        ) : (
          <ul className="divide-line flex flex-col divide-y">
            {notices.data.map((n) => (
              <Row key={n.id} notice={n} />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
