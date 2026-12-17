import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, type Schemas, unwrap } from "@/lib/api";
import { refusalMessage } from "@/lib/stock";

/** The clinical vocabulary doctors pick from (apps/clinical, ClinicalTerm). */
export type Term = Schemas["ClinicalTerm"];
export type TermCategory = Schemas["ClinicalTermCategoryEnum"];

export { refusalMessage };

export const TERM_CATEGORIES: { value: TermCategory; label: string }[] = [
  { value: "complaint", label: "Presenting complaints" },
  { value: "sign", label: "Examination findings" },
  { value: "history", label: "History" },
  { value: "procedure", label: "Procedures" },
  { value: "advice", label: "Advice and plan" },
  { value: "allergen", label: "Allergens" },
  { value: "reaction", label: "Allergic reactions" },
  { value: "direction", label: "Prescription directions" },
  { value: "test_reason", label: "Reasons for a test" },
  { value: "visit_reason", label: "Reasons for a visit" },
  { value: "cancel_reason", label: "Reasons for cancelling" },
  { value: "admission_reason", label: "Reasons for admission" },
  { value: "stock_reason", label: "Reasons for a stock change" },
];

/** Which vocabulary suits each part of a SOAP note. */
export const NOTE_FIELD_CATEGORY = {
  subjective: "complaint",
  objective: "sign",
  plan: "advice",
} as const satisfies Record<string, TermCategory>;

const KEY = ["terms"] as const;

/** ``all`` lists switched-off terms too, for the screen that keeps the vocabulary. */
export function useTerms({
  category,
  q = "",
  all = false,
}: {
  category: TermCategory;
  q?: string;
  all?: boolean;
}) {
  return useQuery({
    queryKey: [...KEY, category, q, all],
    queryFn: async () =>
      (
        await unwrap(
          api.GET("/api/clinical/terms/", {
            params: { query: { category, q: q || undefined, active: all ? "all" : undefined } },
          }),
        )
      ).results,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });
}

function useRefresh() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: KEY });
}

const quiet = { quietErrors: true } as const;

export function useAddTerm() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: Schemas["ClinicalTermRequest"]) =>
      unwrap(api.POST("/api/clinical/terms/", { body })),
    onSettled: () => refresh(),
    meta: quiet,
  });
}

export function useSetTermActive() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      unwrap(
        api.PATCH("/api/clinical/terms/{id}/", { params: { path: { id } }, body: { active } }),
      ),
    onSettled: () => refresh(),
    meta: quiet,
  });
}

export function useLoadStarterTerms() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: () => unwrap(api.POST("/api/clinical/terms/load-starter/")),
    onSettled: () => refresh(),
    meta: quiet,
  });
}

/** Add a picked term to what has been typed, on its own line or after a comma. */
/** Add a sentence-style phrase after what is written, as its own sentence. */
export function appendSentence(text: string, term: string): string {
  const trimmed = text.trimEnd();
  if (!trimmed) return term;
  if (trimmed.toLowerCase().includes(term.toLowerCase())) return text; // already written
  return `${trimmed}${/[.!?]$/.test(trimmed) ? " " : ". "}${term}`;
}

export function appendTerm(text: string, term: string): string {
  const trimmed = text.trimEnd();
  if (!trimmed) return term;
  const last = trimmed.split(/[\n,]/).pop()?.trim().toLowerCase();
  if (last === term.toLowerCase()) return text; // already the last thing written
  return `${trimmed}${trimmed.endsWith(",") ? " " : ", "}${term}`;
}
