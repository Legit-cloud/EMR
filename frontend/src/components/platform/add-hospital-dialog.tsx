"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal, ModalFooter } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { apiError, fieldErrors } from "@/lib/api";
import { useCountries, useProvision, useSettings } from "@/lib/platform";

const FORM_ID = "add-hospital-form";
const EMPTY = {
  name: "",
  admin_first_name: "",
  admin_last_name: "",
  admin_email: "",
  country: "",
};

/** Sets a hospital up by hand (enterprise and custom deals). The administrator is emailed. */
export function AddHospitalDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const provision = useProvision();
  const countries = useCountries();
  const settings = useSettings();
  const [form, setForm] = useState(EMPTY);
  const [problem, setProblem] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  const country = form.country || settings.data?.default_country || "NG";
  const set = (key: keyof typeof EMPTY) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    setFields({});
    try {
      const created = await provision.mutateAsync({ ...form, country });
      toast({
        title: `${created.name} added`,
        description: `An invitation was emailed to ${form.admin_email.trim().toLowerCase()}.`,
        tone: "success",
      });
      setForm(EMPTY);
      onClose();
      router.push(`/platform/hospitals/${created.id}`);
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
      title="Add a hospital"
      description="Set up a customer yourself. Their administrator gets an email to choose a password."
      footer={
        <ModalFooter
          start={
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          }
          end={
            <Button type="submit" form={FORM_ID} loading={provision.isPending}>
              Add hospital
            </Button>
          }
        />
      }
    >
      <form id={FORM_ID} noValidate onSubmit={submit} className="flex flex-col gap-4">
        {problem && <Banner tone="danger" live title={problem} />}
        <Input label="Hospital name" value={form.name} onChange={set("name")} error={fields.name} />
        <Select
          label="Country"
          hint="Sets the currency and time zone."
          value={country}
          onValueChange={(country) => setForm((f) => ({ ...f, country }))}
          options={(countries.data ?? []).map((c) => ({
            value: c.code,
            label: `${c.name} (${c.currency})`,
          }))}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Administrator's first name"
            value={form.admin_first_name}
            onChange={set("admin_first_name")}
            error={fields.admin_first_name}
          />
          <Input
            label="Administrator's last name"
            value={form.admin_last_name}
            onChange={set("admin_last_name")}
            error={fields.admin_last_name}
          />
        </div>
        <Input
          label="Administrator's email"
          type="email"
          autoComplete="off"
          value={form.admin_email}
          onChange={set("admin_email")}
          error={fields.admin_email}
        />
      </form>
    </Modal>
  );
}
