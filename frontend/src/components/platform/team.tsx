"use client";

import { Plus, ShieldCheck, ShieldWarning } from "@phosphor-icons/react";
import { type FormEvent, useState } from "react";

import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Input } from "@/components/ui/input";
import { Modal, ModalFooter } from "@/components/ui/modal";
import { StatusPill } from "@/components/ui/status-pill";
import { useToast } from "@/components/ui/toast";
import { apiError, fieldErrors } from "@/lib/api";
import {
  ago,
  type TeamMember,
  useInviteMember,
  useResendTeamInvite,
  useTeam,
} from "@/lib/platform";

import { Initials, PageHeader } from "./parts";

const FORM_ID = "invite-member-form";
const EMPTY = { first_name: "", last_name: "", email: "" };

function InviteDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const invite = useInviteMember();
  const [form, setForm] = useState(EMPTY);
  const [problem, setProblem] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const set = (k: keyof typeof EMPTY) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    setFields({});
    try {
      const member = await invite.mutateAsync(form);
      toast({
        title: `${member.name} invited`,
        description: `An email with a link to choose a password was sent to ${member.email}.`,
        tone: "success",
      });
      setForm(EMPTY);
      onClose();
    } catch (error) {
      const body = apiError(error);
      setFields(fieldErrors(body));
      setProblem(
        Object.keys(fieldErrors(body)).length ? "Check the highlighted fields." : body.message,
      );
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title="Invite a team member"
      description="They get full access to this console. They choose a password from the email, then set up an authenticator."
      footer={
        <ModalFooter
          start={
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          }
          end={
            <Button type="submit" form={FORM_ID} loading={invite.isPending}>
              Send invitation
            </Button>
          }
        />
      }
    >
      <form id={FORM_ID} noValidate onSubmit={submit} className="flex flex-col gap-4">
        {problem && <Banner tone="danger" live title={problem} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="First name"
            value={form.first_name}
            onChange={set("first_name")}
            error={fields.first_name}
          />
          <Input
            label="Last name"
            value={form.last_name}
            onChange={set("last_name")}
            error={fields.last_name}
          />
        </div>
        <Input
          label="Work email"
          type="email"
          autoComplete="off"
          value={form.email}
          onChange={set("email")}
          error={fields.email}
        />
      </form>
    </Modal>
  );
}

/** The platform team's list, with an invite button. Used on its own page and in Settings. */
export function TeamPanel() {
  const team = useTeam();
  const resend = useResendTeamInvite();
  const toast = useToast();
  const [inviting, setInviting] = useState(false);

  async function again(m: TeamMember) {
    try {
      await resend.mutateAsync(m.id);
      toast({ title: "Invitation sent", description: m.email, tone: "success" });
    } catch (error) {
      toast({ title: apiError(error).message, tone: "error" });
    }
  }

  const columns: Column<TeamMember>[] = [
    {
      id: "name",
      header: "Person",
      cell: (m) => (
        <div className="flex min-w-0 items-center gap-3">
          <Initials name={m.name || m.username} size={36} />
          <div className="flex min-w-0 flex-col">
            <span className="text-body text-ink-900 font-semibold">{m.name || m.username}</span>
            <span className="text-small text-ink-500 break-all">{m.email}</span>
          </div>
        </div>
      ),
    },
    {
      id: "mfa",
      header: "Authenticator",
      cell: (m) => (
        <StatusPill
          status={
            m.has_authenticator
              ? { label: "Set up", tone: "green", icon: ShieldCheck }
              : { label: "Not set up", tone: "amber", icon: ShieldWarning }
          }
        />
      ),
    },
    { id: "last", header: "Last signed in", cell: (m) => ago(m.last_login) },
    {
      id: "active",
      header: "Access",
      cell: (m) => (m.is_active ? "Active" : <span className="text-pink-text">Switched off</span>),
    },
    {
      id: "invite",
      header: "Invitation",
      cell: (m) =>
        m.last_login ? (
          <span className="text-small text-ink-500">Accepted</span>
        ) : (
          <Button
            variant="outline"
            aria-label={`Resend invitation to ${m.name || m.email}`}
            loading={resend.isPending}
            onClick={() => again(m)}
          >
            Resend
          </Button>
        ),
    },
  ];

  return (
    <Card
      title="Platform team"
      action={
        <Button icon={Plus} onClick={() => setInviting(true)}>
          Invite team member
        </Button>
      }
    >
      <p className="text-body-regular text-ink-600">
        Everyone who can open this console. Each needs an authenticator, and every change they make
        is recorded.
      </p>
      <DataTable
        caption="Platform team"
        columns={columns}
        rows={team.data}
        rowId={(m) => m.id}
        error={team.isError}
        onRetry={() => team.refetch()}
        empty={<p className="text-body-regular text-ink-600 p-6 text-center">No one yet.</p>}
      />
      <InviteDialog open={inviting} onClose={() => setInviting(false)} />
    </Card>
  );
}

export function TeamScreen() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Admin"
        title="Platform team"
        description="Invite people to the platform team and see who has set up their sign-in."
      />
      <TeamPanel />
    </div>
  );
}
