"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal, ModalFooter } from "@/components/ui/modal";
import { api, apiError } from "@/lib/api";
import { setStepUpAsker } from "@/lib/step-up";

const FORM_ID = "step-up-form";

/**
 * Asks for a fresh authenticator code before a risky action, then lets the action carry on.
 * Mounted once in the staff app; the request layer calls it (lib/step-up.ts).
 */
export function StepUpDialog() {
  const [open, setOpen] = useState(false);
  const answer = useRef<((confirmed: boolean) => void) | null>(null);

  useEffect(() => {
    setStepUpAsker(
      () =>
        new Promise<boolean>((resolve) => {
          answer.current = resolve;
          setOpen(true);
        }),
    );
    return () => {
      // Leaving the page mid-question counts as cancelling it, so nothing waits forever.
      answer.current?.(false);
      answer.current = null;
      setStepUpAsker(null);
    };
  }, []);

  function finish(confirmed: boolean) {
    setOpen(false);
    answer.current?.(confirmed);
    answer.current = null;
  }

  return open ? <Form onDone={finish} /> : null;
}

function Form({ onDone }: { onDone: (confirmed: boolean) => void }) {
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    const { error } = await api.POST("/api/accounts/auth/step-up/", {
      body: { otp_token: code },
    });
    setBusy(false);
    if (error) {
      setCode("");
      return setProblem(
        apiError(error).code === "throttled"
          ? "Too many attempts. Wait a minute and try again."
          : "That code is not valid. Check the app and try again.",
      );
    }
    onDone(true);
  }

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onDone(false)}
      title="Confirm it is you"
      description="This action needs a fresh code from your authenticator app."
      size="confirm"
      footer={
        <ModalFooter
          start={
            <Button variant="ghost" onClick={() => onDone(false)}>
              Cancel
            </Button>
          }
          end={
            <Button type="submit" form={FORM_ID} loading={busy}>
              Confirm
            </Button>
          }
        />
      }
    >
      <form id={FORM_ID} noValidate onSubmit={submit} className="flex flex-col gap-4">
        {problem && <Banner tone="danger" live title={problem} />}
        <Input
          label="Authenticator code"
          name="otp"
          autoComplete="one-time-code"
          maxLength={20}
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/[^0-9a-zA-Z -]/g, ""))}
          hint="Six digits from the app, or one of your recovery codes."
          className="tnum"
        />
      </form>
    </Modal>
  );
}
