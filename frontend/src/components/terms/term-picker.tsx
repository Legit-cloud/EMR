"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type TermCategory, useTerms } from "@/lib/terms";
import { useDebounced } from "@/lib/use-debounced";

type Props = {
  category: TermCategory;
  /** What the picker is for, read out to screen readers: "Presenting complaints". */
  label: string;
  onPick: (term: string) => void;
};

/**
 * A search box and the first few phrases of a vocabulary, so a doctor taps a term instead of
 * typing it. What is picked is added to the note; the doctor can still type anything.
 */
export function TermPicker({ category, label, onPick }: Props) {
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim(), 250);
  const terms = useTerms({ category, q });
  const rows = terms.data ?? [];

  if (terms.isError) return null; // typing still works; a vocabulary failure never blocks a note
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
      <Input
        label={`Find in ${label.toLowerCase()}`}
        hideLabel
        placeholder={`Find in ${label.toLowerCase()}`}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <div className="flex flex-wrap gap-2">
        {rows.slice(0, 10).map((term) => (
          <Button key={term.id} variant="outline" onClick={() => onPick(term.term)}>
            {term.term}
          </Button>
        ))}
        {terms.isSuccess && rows.length === 0 && (
          <span className="text-small text-ink-600">No match. You can still type it.</span>
        )}
      </div>
    </div>
  );
}
