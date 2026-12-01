"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import {
  Button,
  Dialog,
  Field,
  Loading,
  LoadFailed,
  Notice,
  Select,
  TextArea,
} from "@/components/legacy-ui";
import { api, apiError, fieldErrors, unwrap, type Schemas } from "@/lib/api";
import { formatDateTime, humanise } from "@/lib/format";

type Message = Schemas["Message"];
type Recipient = Schemas["Recipient"];
type Box = "inbox" | "sent";

/** Private messages between staff. The person to write to is picked from the staff list. */
export function MessagesScreen() {
  const [box, setBox] = useState<Box>("inbox");
  const [composing, setComposing] = useState(false);
  const [open, setOpen] = useState<Message | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const list = useQuery({
    queryKey: ["messages", "list", box],
    queryFn: () =>
      unwrap(api.GET("/api/messaging/messages/", { params: { query: { box, page_size: "100" } } })),
  });
  const count = useQuery({
    queryKey: ["messages", "unread"],
    queryFn: () => unwrap(api.GET("/api/messaging/messages/unread/")),
  });
  const rows = list.data?.results;
  const unread = count.data?.unread ?? 0;
  const load = () => queryClient.invalidateQueries({ queryKey: ["messages"] });

  async function show(message: Message) {
    setOpen(message);
    if (box === "inbox" && !message.read_at) {
      await api.POST("/api/messaging/messages/{id}/read/", {
        params: { path: { id: message.id } },
      });
      load();
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Messages</h1>
        <Button onClick={() => setComposing(true)}>New message</Button>
      </div>
      <div aria-live="polite">{notice && <Notice tone="success" title={notice} />}</div>
      <div role="group" aria-label="Mailbox" className="flex gap-2">
        <Button variant={box === "inbox" ? "primary" : "secondary"} onClick={() => setBox("inbox")}>
          Inbox{unread > 0 ? ` (${unread} unread)` : ""}
        </Button>
        <Button variant={box === "sent" ? "primary" : "secondary"} onClick={() => setBox("sent")}>
          Sent
        </Button>
      </div>
      {list.isPending && <Loading />}
      {list.isError && <LoadFailed what="Messages" onRetry={load} />}
      {rows && (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
          {rows.length === 0 && (
            <li className="p-4 text-slate-600">
              {box === "inbox" ? "Your inbox is empty." : "You have not sent anything yet."}
            </li>
          )}
          {rows.map((m) => (
            <li key={m.id} data-testid="message-row">
              <button
                type="button"
                onClick={() => show(m)}
                className="flex min-h-11 w-full flex-col gap-0.5 p-3 text-left hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <span className={box === "inbox" && !m.read_at ? "font-semibold" : ""}>
                  {box === "inbox" ? m.sender_name : `To ${m.recipient_name}`}: {m.subject}
                </span>
                <span className="text-xs text-slate-600">{formatDateTime(m.created_at)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <ComposeDialog
        open={composing}
        onClose={() => setComposing(false)}
        onDone={() => {
          setComposing(false);
          setNotice("Message sent.");
          if (box === "sent") load();
          else setBox("sent");
        }}
      />
      <Dialog open={open !== null} title={open?.subject ?? ""} onClose={() => setOpen(null)}>
        <div className="flex flex-col gap-3">
          <p className="text-sm text-slate-600">
            From {open?.sender_name} to {open?.recipient_name} · {formatDateTime(open?.created_at)}
          </p>
          <p className="whitespace-pre-wrap">{open?.body}</p>
          <div className="flex justify-end">
            <Button variant="secondary" onClick={() => setOpen(null)}>
              Close
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

function ComposeDialog({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  return (
    <Dialog open={open} title="New message" onClose={onClose}>
      {open && <ComposeForm onClose={onClose} onDone={onDone} />}
    </Dialog>
  );
}

function ComposeForm({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({ recipient: "", subject: "", body: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const recipients = useQuery({
    queryKey: ["messages", "recipients"],
    queryFn: () => unwrap(api.GET("/api/messaging/messages/recipients/")),
  });
  const people: Recipient[] | undefined = recipients.data;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const { error } = await api.POST("/api/messaging/messages/", { body: form });
    if (error) {
      const problem = apiError(error);
      const fields = fieldErrors(problem);
      return setErrors(
        Object.keys(fields).length > 0 ? fields : { non_field_errors: problem.message },
      );
    }
    onDone();
  }

  return (
    <>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <Select
          label="To"
          required
          value={form.recipient}
          onChange={(e) => setForm({ ...form, recipient: e.target.value })}
          error={errors.recipient}
        >
          <option value="">{people === undefined ? "Loading staff…" : "Choose a person"}</option>
          {(people ?? []).map((p) => (
            <option key={p.id} value={p.id}>
              {[p.title, p.name].filter(Boolean).join(" ")} ({humanise(p.staff_type)})
            </option>
          ))}
        </Select>
        <Field
          label="Subject"
          required
          maxLength={200}
          value={form.subject}
          onChange={(e) => setForm({ ...form, subject: e.target.value })}
          error={errors.subject}
        />
        <TextArea
          label="Message"
          required
          rows={6}
          value={form.body}
          onChange={(e) => setForm({ ...form, body: e.target.value })}
          error={errors.body}
          hint="Do not put patient details in a message unless the work needs it."
        />
        {errors.non_field_errors && <Notice tone="error" title={errors.non_field_errors} />}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!form.recipient || !form.subject || !form.body}>
            Send
          </Button>
        </div>
      </form>
    </>
  );
}
