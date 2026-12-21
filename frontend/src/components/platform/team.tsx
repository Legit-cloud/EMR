"use client";

import {
  DotsThreeVertical,
  Plus,
  Power,
  ShieldCheck,
  ShieldWarning,
  UserGear,
} from "@phosphor-icons/react";
import { type FormEvent, useState } from "react";

import { Banner } from "@/components/ui/banner";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Textarea } from "@/components/ui/input";
import { Input } from "@/components/ui/input";
import { Menu } from "@/components/ui/menu";
import { Modal, ModalFooter } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { StatusPill } from "@/components/ui/status-pill";
import { useToast } from "@/components/ui/toast";
import { apiError, fieldErrors } from "@/lib/api";
import {
  ago,
  type PlatformRole,
  ROLE_HINT,
  ROLE_TEXT,
  type TeamMember,
  useInviteMember,
  useSetTeamAccess,
  useSetTeamRole,
  useResendTeamInvite,
  useTeam,
} from "@/lib/platform";

import { Initials, PageHeader } from "./parts";

const FORM_ID = "invite-member-form";
const EMPTY = { first_name: "", last_name: "", email: "", role: "support" };
const ROLE_OPTIONS = (Object.keys(ROLE_TEXT) as PlatformRole[]).map((r) => ({
  value: r,
  label: ROLE_TEXT[r],
}));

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
      description="They choose a password from the email, then set up an authenticator. What they can change depends on their role."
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
        <Select
          label="Role"
          hint={ROLE_HINT[form.role as PlatformRole]}
          value={form.role}
          onValueChange={(role) => setForm((f) => ({ ...f, role }))}
          options={ROLE_OPTIONS}
        />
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

function RoleDialog({ member, onClose }: { member: TeamMember; onClose: () => void }) {
  const toast = useToast();
  const save = useSetTeamRole(member.id);
  const [role, setRole] = useState(member.role);
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    try {
      await save.mutateAsync(role);
      toast({ title: `${member.name} is now ${ROLE_TEXT[role as PlatformRole]}`, tone: "success" });
      onClose();
    } catch (error) {
      setProblem(apiError(error).message);
    }
  }

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      size="confirm"
      title={`Change the role of ${member.name}`}
      description="They are signed out of the console and sign in again with the new role."
      footer={
        <ModalFooter
          start={
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          }
          end={
            <Button type="submit" form="role-form" loading={save.isPending}>
              Save role
            </Button>
          }
        />
      }
    >
      <form id="role-form" noValidate onSubmit={submit} className="flex flex-col gap-4">
        {problem && <Banner tone="danger" live title={problem} />}
        <Select
          label="Role"
          hint={ROLE_HINT[role as PlatformRole]}
          value={role}
          onValueChange={setRole}
          options={ROLE_OPTIONS}
        />
      </form>
    </Modal>
  );
}

function AccessDialog({ member, onClose }: { member: TeamMember; onClose: () => void }) {
  const toast = useToast();
  const save = useSetTeamAccess(member.id);
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const turningOff = member.is_active;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    try {
      await save.mutateAsync({ active: !turningOff, reason });
      toast({
        title: turningOff ? `${member.name} switched off` : `${member.name} switched on`,
        tone: "success",
      });
      onClose();
    } catch (error) {
      setProblem(apiError(error).message);
    }
  }

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      size="confirm"
      title={turningOff ? `Switch off ${member.name}?` : `Switch on ${member.name}?`}
      description={
        turningOff
          ? "They are signed out now and cannot open the console until you switch them back on."
          : "They can sign in to the console again."
      }
      footer={
        <ModalFooter
          start={
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          }
          end={
            <Button type="submit" form="access-form" loading={save.isPending}>
              {turningOff ? "Switch off" : "Switch on"}
            </Button>
          }
        />
      }
    >
      <form id="access-form" noValidate onSubmit={submit} className="flex flex-col gap-4">
        {problem && <Banner tone="danger" live title={problem} />}
        <Textarea
          label="Reason"
          hint="Kept on record with who did it."
          rows={3}
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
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
  const [roleFor, setRoleFor] = useState<TeamMember | null>(null);
  const [accessFor, setAccessFor] = useState<TeamMember | null>(null);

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
      id: "role",
      header: "Role",
      cell: (m) => (
        <span className="text-body text-ink-900">
          {ROLE_TEXT[m.role as PlatformRole] ?? m.role}
        </span>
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
      id: "more",
      header: "Manage",
      cell: (m) => (
        <Menu
          trigger={<IconButton icon={DotsThreeVertical} label={`Manage ${m.name || m.email}`} />}
          items={[
            { label: "Change role", icon: UserGear, onSelect: () => setRoleFor(m) },
            {
              label: m.is_active ? "Switch off access" : "Switch on access",
              icon: Power,
              danger: m.is_active,
              onSelect: () => setAccessFor(m),
            },
          ]}
        />
      ),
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
      {roleFor && <RoleDialog key={roleFor.id} member={roleFor} onClose={() => setRoleFor(null)} />}
      {accessFor && (
        <AccessDialog key={accessFor.id} member={accessFor} onClose={() => setAccessFor(null)} />
      )}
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
