"use client";

import { CheckCircle, Circle, Hourglass, PaperPlaneTilt } from "@phosphor-icons/react";
import Link from "next/link";
import { type FormEvent, useState } from "react";

import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import { Loading } from "@/components/ui/skeleton";
import { StatusPill } from "@/components/ui/status-pill";
import { useToast } from "@/components/ui/toast";
import { apiError } from "@/lib/api";
import { cx } from "@/lib/cx";
import {
  ago,
  formatDate,
  type Ticket,
  TICKET_TEXT,
  useReplyToTicket,
  useTicket,
  useTickets,
} from "@/lib/platform";
import type { StatusSpec } from "@/lib/status-map";

import { PageHeader, Quiet } from "./parts";

const SPEC: Record<string, StatusSpec> = {
  open: { label: "Open", tone: "amber", icon: Circle },
  pending: { label: "Waiting", tone: "sky", icon: Hourglass },
  solved: { label: "Solved", tone: "green", icon: CheckCircle },
};

export function TicketStatus({ status }: { status: string }) {
  return (
    <StatusPill
      status={SPEC[status] ?? { label: TICKET_TEXT[status] ?? status, tone: "grey", icon: Circle }}
    />
  );
}

function Thread({ id }: { id: string }) {
  const toast = useToast();
  const ticket = useTicket(id);
  const reply = useReplyToTicket(id);
  const [body, setBody] = useState("");
  const [status, setStatus] = useState("pending");
  const [problem, setProblem] = useState<string | null>(null);

  if (!ticket.data) return <Loading label="Loading the ticket">{null}</Loading>;
  const t = ticket.data;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    try {
      await reply.mutateAsync({ body, status });
      setBody("");
      toast({ title: "Reply sent", tone: "success" });
    } catch (error) {
      setProblem(apiError(error).message);
    }
  }

  return (
    <Card title={t.subject} action={<TicketStatus status={t.status} />}>
      <p className="text-small text-ink-500">
        <Link
          href={`/platform/hospitals/${t.hospital_id}`}
          className="font-semibold text-blue-600 hover:underline"
        >
          {t.hospital}
        </Link>
        {" · "}
        {t.created_by} · opened {formatDate(t.created_at)}
        {t.priority === "urgent" && <span className="text-pink-text font-semibold"> · Urgent</span>}
      </p>
      <ul className="flex flex-col gap-3" aria-label="Conversation">
        {t.thread.map((m) => (
          <li
            key={m.id}
            className={cx(
              "rounded-control flex max-w-[85%] flex-col gap-1 p-3",
              m.from_platform ? "bg-blue-50 self-end" : "bg-surface-muted self-start",
            )}
          >
            <p className="text-body-regular text-ink-900 whitespace-pre-wrap">{m.body}</p>
            <span className="text-small text-ink-500">
              {m.author} · {formatDate(m.created_at)}
            </span>
          </li>
        ))}
      </ul>
      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        {problem && <Banner tone="danger" live title={problem} />}
        <Textarea
          label="Your reply"
          hint="Never put patient information in a reply."
          rows={3}
          maxLength={4000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <div className="flex flex-wrap items-end gap-3">
          <Select
            label="After sending, mark as"
            value={status}
            onValueChange={setStatus}
            options={[
              { value: "pending", label: "Waiting for the hospital" },
              { value: "solved", label: "Solved" },
              { value: "open", label: "Still open" },
            ]}
            className="w-64"
          />
          <Button
            type="submit"
            icon={PaperPlaneTilt}
            loading={reply.isPending}
            disabled={!body.trim()}
          >
            Send reply
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function TicketsScreen() {
  const [filter, setFilter] = useState("open");
  const [selected, setSelected] = useState<string | null>(null);
  const tickets = useTickets(filter);
  const rows: Ticket[] = tickets.data ?? [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Operations"
        title="Support tickets"
        description="Requests from hospital staff. Answer them here; they see your reply in their app. Tickets never hold patient information."
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Card>
          <SegmentedControl
            label="Show tickets"
            value={filter}
            onValueChange={(v) => {
              setFilter(v);
              setSelected(null);
            }}
            options={[
              { value: "open", label: "Open" },
              { value: "pending", label: "Waiting" },
              { value: "solved", label: "Solved" },
              { value: "", label: "All" },
            ]}
          />
          {tickets.isError ? (
            <Banner tone="danger" title="The tickets could not be loaded." />
          ) : !tickets.data ? (
            <Loading label="Loading tickets">{null}</Loading>
          ) : rows.length === 0 ? (
            <Quiet>Nothing here.</Quiet>
          ) : (
            <ul className="divide-line flex flex-col divide-y">
              {rows.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(t.id)}
                    aria-current={selected === t.id}
                    className={cx(
                      "rounded-control flex w-full flex-col gap-1 p-3 text-left",
                      selected === t.id ? "bg-blue-50" : "hover:bg-surface-muted",
                    )}
                  >
                    <span className="text-body text-ink-900 flex items-center justify-between gap-2 font-semibold">
                      <span className="truncate">{t.subject}</span>
                      <TicketStatus status={t.status} />
                    </span>
                    <span className="text-small text-ink-500">
                      {t.hospital} · {t.messages} {t.messages === 1 ? "message" : "messages"} ·{" "}
                      {ago(t.last_activity_at)}
                      {t.priority === "urgent" && (
                        <span className="text-pink-text font-semibold"> · Urgent</span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
        {selected ? (
          <Thread key={selected} id={selected} />
        ) : (
          <Card>
            <Quiet>Choose a ticket to read it and reply.</Quiet>
          </Card>
        )}
      </div>
    </div>
  );
}
