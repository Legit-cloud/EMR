"use client";

import { PaperPlaneTilt, Plus } from "@phosphor-icons/react";
import { type FormEvent, useState } from "react";

import { TicketStatus } from "@/components/platform/tickets";
import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Modal, ModalFooter } from "@/components/ui/modal";
import { Loading } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { apiError } from "@/lib/api";
import { cx } from "@/lib/cx";
import {
  formatDate,
  useMyTicket,
  useMyTickets,
  useOpenTicket,
  useReplyToMyTicket,
  useSupportInfo,
} from "@/lib/platform";

const NO_PATIENTS = "Do not include patient names, numbers or records. We never need them to help.";

function NewTicket({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const create = useOpenTicket();
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    try {
      await create.mutateAsync({ subject, body, priority: "normal" });
      toast({ title: "Request sent", tone: "success" });
      setSubject("");
      setBody("");
      onClose();
    } catch (error) {
      setProblem(apiError(error).message);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title="Ask for help"
      description={NO_PATIENTS}
      footer={
        <ModalFooter
          start={
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          }
          end={
            <Button type="submit" form="ticket-form" loading={create.isPending}>
              Send request
            </Button>
          }
        />
      }
    >
      <form id="ticket-form" noValidate onSubmit={submit} className="flex flex-col gap-4">
        {problem && <Banner tone="danger" live title={problem} />}
        <Input label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
        <Textarea
          label="What do you need?"
          rows={5}
          maxLength={4000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </form>
    </Modal>
  );
}

function Thread({ id }: { id: string }) {
  const toast = useToast();
  const ticket = useMyTicket(id);
  const reply = useReplyToMyTicket(id);
  const [body, setBody] = useState("");

  if (!ticket.data) return <Loading label="Loading the request">{null}</Loading>;
  const t = ticket.data;

  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      await reply.mutateAsync(body);
      setBody("");
    } catch (error) {
      toast({ title: apiError(error).message, tone: "error" });
    }
  }

  return (
    <Card title={t.subject} action={<TicketStatus status={t.status} />}>
      <ul className="flex flex-col gap-3" aria-label="Conversation">
        {t.thread.map((m) => (
          <li
            key={m.id}
            className={cx(
              "rounded-control flex max-w-[85%] flex-col gap-1 p-3",
              m.from_platform ? "bg-blue-50 self-start" : "bg-surface-muted self-end",
            )}
          >
            <p className="text-body-regular text-ink-900 whitespace-pre-wrap">{m.body}</p>
            <span className="text-small text-ink-500">
              {m.from_platform ? "Platform support" : m.author} · {formatDate(m.created_at)}
            </span>
          </li>
        ))}
      </ul>
      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        <Textarea
          label="Your reply"
          hint={NO_PATIENTS}
          rows={3}
          maxLength={4000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <div>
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

export function SupportScreen() {
  const tickets = useMyTickets();
  const info = useSupportInfo();
  const [selected, setSelected] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-page-title text-ink-900">Support</h1>
          <p className="text-body-regular text-ink-600">
            Ask the platform team for help.{" "}
            {info.data?.support_email ? (
              <>
                You can also write to{" "}
                <a
                  className="font-semibold text-blue-600"
                  href={`mailto:${info.data.support_email}`}
                >
                  {info.data.support_email}
                </a>
                .
              </>
            ) : null}
          </p>
        </div>
        <Button icon={Plus} onClick={() => setCreating(true)}>
          New request
        </Button>
      </div>
      <Banner tone="info" title={NO_PATIENTS} />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Card title="Your requests">
          {tickets.isError ? (
            <Banner tone="danger" title="Your requests could not be loaded." />
          ) : !tickets.data ? (
            <Loading label="Loading requests">{null}</Loading>
          ) : tickets.data.length === 0 ? (
            <p className="text-body-regular text-ink-500">No requests yet.</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {tickets.data.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(t.id)}
                    className={cx(
                      "rounded-control flex w-full items-center justify-between gap-2 p-3 text-left",
                      selected === t.id ? "bg-blue-50" : "hover:bg-surface-muted",
                    )}
                  >
                    <span className="text-body text-ink-900 truncate font-semibold">
                      {t.subject}
                    </span>
                    <TicketStatus status={t.status} />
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
            <p className="text-body-regular text-ink-500">
              Choose a request to read the conversation.
            </p>
          </Card>
        )}
      </div>
      <NewTicket open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}
