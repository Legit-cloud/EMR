import { http, HttpResponse } from "msw";

import type { Schemas } from "@/lib/api";

/** The clinical vocabulary, shaped like apps/clinical (ClinicalTerm). Synthetic data. */
type Term = Schemas["ClinicalTerm"];
type Mutable<T> = { -readonly [K in keyof T]: T[K] };

const LABELS: Record<Term["category"], string> = {
  complaint: "Presenting complaint",
  sign: "Examination finding",
  history: "History",
  procedure: "Procedure",
  advice: "Advice and plan",
  allergen: "Allergen",
  reaction: "Allergic reaction",
  direction: "Prescription directions",
  test_reason: "Reason for a test",
  visit_reason: "Reason for a visit",
  cancel_reason: "Reason for cancelling",
  admission_reason: "Reason for admission",
  stock_reason: "Reason for a stock change",
};

function seeded(): Mutable<Term>[] {
  const make = (category: Term["category"], term: string, n: number, active = true) => ({
    id: `term-${n}`,
    category,
    category_label: LABELS[category],
    term,
    code: "",
    active,
  });
  return [
    make("complaint", "Fever", 1),
    make("complaint", "Headache", 2),
    make("complaint", "Cough", 3),
    make("complaint", "Hiccups", 4, false),
    make("sign", "Pallor", 5),
    make("advice", "Rest and plenty of fluids", 6),
    make("allergen", "Penicillin", 7),
    make("allergen", "Peanut", 8),
    make("reaction", "Hives (urticaria)", 9),
    make("reaction", "Wheezing", 10),
    make("direction", "Take after meals", 11),
    make("direction", "Complete the full course, even if you feel better", 12),
    make("test_reason", "Fever, to exclude malaria", 13),
    make("test_reason", "Screening for diabetes", 14),
    make("visit_reason", "Follow-up visit", 15),
    make("visit_reason", "Antenatal visit", 16),
    make("cancel_reason", "Patient asked to cancel", 17),
    make("cancel_reason", "Doctor unavailable", 18),
    make("admission_reason", "Severe malaria", 19),
    make("admission_reason", "Labour and delivery", 20),
    make("stock_reason", "Expired", 21),
    make("stock_reason", "Stock count correction", 22),
  ];
}

export let terms = seeded();
export const termMocks = { starterLoaded: 0 };
export const resetTermMocks = () => {
  terms = seeded();
  termMocks.starterLoaded = 0;
};

export const termHandlers = [
  http.get("*/api/clinical/terms/", ({ request }) => {
    const url = new URL(request.url);
    const category = url.searchParams.get("category");
    const q = (url.searchParams.get("q") ?? "").toLowerCase();
    const all = url.searchParams.get("active") === "all";
    const rows = terms.filter(
      (t) =>
        (!category || t.category === category) &&
        (all || t.active) &&
        (!q || t.term.toLowerCase().includes(q)),
    );
    return HttpResponse.json({ count: rows.length, next: null, previous: null, results: rows });
  }),
  http.post("*/api/clinical/terms/load-starter/", () => {
    termMocks.starterLoaded += 1;
    return HttpResponse.json({ added: 0 });
  }),
  http.post("*/api/clinical/terms/", async ({ request }) => {
    const body = (await request.json()) as Schemas["ClinicalTermRequest"];
    if (terms.some((t) => t.category === body.category && t.term === body.term)) {
      return HttpResponse.json(
        {
          error: {
            code: "validation_error",
            message: "That term is already in this group.",
            details: {},
          },
        },
        { status: 400 },
      );
    }
    const term: Mutable<Term> = {
      id: `term-${terms.length + 1}`,
      category: body.category,
      category_label: LABELS[body.category],
      term: body.term,
      code: body.code ?? "",
      active: true,
    };
    terms.push(term);
    return HttpResponse.json(term, { status: 201 });
  }),
  http.patch("*/api/clinical/terms/:id/", async ({ params, request }) => {
    const body = (await request.json()) as { active?: boolean };
    const term = terms.find((t) => t.id === params.id);
    if (!term) return HttpResponse.json({}, { status: 404 });
    if (body.active !== undefined) term.active = body.active;
    return HttpResponse.json(term);
  }),
];
