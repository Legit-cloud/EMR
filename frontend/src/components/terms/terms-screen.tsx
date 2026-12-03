"use client";

import { useState, type FormEvent } from "react";

import { NoAccess } from "@/components/auth/no-access";
import { Banner } from "@/components/ui/banner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ChoiceChips } from "@/components/ui/choice";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { ApiRequestError } from "@/lib/api";
import {
  refusalMessage,
  type TermCategory,
  TERM_CATEGORIES,
  useAddTerm,
  useLoadStarterTerms,
  useSetTermActive,
  useTerms,
} from "@/lib/terms";

/**
 * The phrases doctors pick for complaints, findings, history, procedures and advice. The tenant
 * admin and the clinical director add their own and switch terms off; nothing is deleted, so
 * notes that used a term stay readable.
 */
export function TermsScreen() {
  const toast = useToast();
  const [category, setCategory] = useState<TermCategory>("complaint");
  const terms = useTerms({ category, all: true });
  const add = useAddTerm();
  const setActive = useSetTermActive();
  const starter = useLoadStarterTerms();
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  if (terms.error instanceof ApiRequestError && terms.error.status === 403) {
    return <NoAccess what="the clinical vocabulary" asPage />;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) return setProblem("Write the term.");
    setProblem(null);
    try {
      await add.mutateAsync({ category, term: text.trim() });
    } catch (failure) {
      return setProblem(refusalMessage(failure));
    }
    setText("");
    toast({ title: "Term added", tone: "success" });
  }

  async function loadStarter() {
    try {
      const { added } = await starter.mutateAsync();
      toast({
        title: added ? `${added} terms added` : "The starter list is already here",
        tone: "success",
      });
    } catch (failure) {
      setProblem(refusalMessage(failure));
    }
  }

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-page-title text-ink-900">Clinical terms</h1>
        <Button variant="outline" loading={starter.isPending} onClick={loadStarter}>
          Add any missing starter terms
        </Button>
      </header>
      <p className="text-body text-ink-600">
        Doctors pick these when writing notes, so the same thing is always worded the same way.
      </p>
      {problem && <Banner tone="danger" live title={problem} />}
      <ChoiceChips
        legend="Group"
        options={TERM_CATEGORIES}
        value={category}
        onValueChange={(value) => setCategory(value as TermCategory)}
      />
      <Card title="Add a term">
        <form noValidate onSubmit={submit} className="flex flex-wrap items-end gap-3">
          <div className="min-w-64 flex-1">
            <Input label="Term" value={text} onChange={(event) => setText(event.target.value)} />
          </div>
          <Button type="submit" loading={add.isPending}>
            Add term
          </Button>
        </form>
      </Card>
      <Card title={TERM_CATEGORIES.find((c) => c.value === category)?.label}>
        {terms.isError ? (
          <p role="alert" className="text-body text-ink-600">
            The terms could not be loaded.
          </p>
        ) : (
          <ul className="divide-line flex flex-col divide-y">
            {(terms.data ?? []).map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 py-2">
                <span className={row.active ? "text-body text-ink-900" : "text-body text-ink-400"}>
                  {row.term}
                  {!row.active && " (switched off)"}
                </span>
                <Button
                  variant="ghost"
                  aria-label={`${row.active ? "Switch off" : "Switch on"} ${row.term}`}
                  onClick={() => setActive.mutate({ id: row.id, active: !row.active })}
                >
                  {row.active ? "Switch off" : "Switch on"}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
