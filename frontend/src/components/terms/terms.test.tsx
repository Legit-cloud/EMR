import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TermPicker } from "@/components/terms/term-picker";
import { TermsScreen } from "@/components/terms/terms-screen";
import { ToastProvider } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { createQueryClient } from "@/lib/query";
import { SessionContext } from "@/lib/session";
import { appendSentence, appendTerm } from "@/lib/terms";
import { MOCK_USERS, resetAuthMocks } from "@/mocks/auth";
import { resetTermMocks, termMocks, terms } from "@/mocks/terms";

vi.setConfig({ testTimeout: 90_000 });

function renderWith(who: string, children: React.ReactNode) {
  resetAuthMocks(who);
  const client = createQueryClient(vi.fn());
  client.setDefaultOptions({ queries: { retry: false, staleTime: 0 } });
  return render(
    <ToastProvider>
      <QueryClientProvider client={client}>
        <TooltipProvider>
          <SessionContext.Provider value={MOCK_USERS[who]}>{children}</SessionContext.Provider>
        </TooltipProvider>
      </QueryClientProvider>
    </ToastProvider>,
  );
}

beforeEach(resetTermMocks);

describe("adding a picked phrase to a note", () => {
  it("starts the text, adds after a comma, and never repeats the last phrase", () => {
    expect(appendTerm("", "Fever")).toBe("Fever");
    expect(appendTerm("Fever", "Headache")).toBe("Fever, Headache");
    expect(appendTerm("Fever, ", "Cough")).toBe("Fever, Cough");
    expect(appendTerm("Fever, Cough", "cough")).toBe("Fever, Cough");
    expect(appendTerm("Fever for 3 days", "Fever")).toBe("Fever for 3 days, Fever");
  });
});

describe("term picker", () => {
  it("offers the phrases of its group and hands the one tapped to the note", async () => {
    const picked = vi.fn();
    renderWith(
      "ada.doctor",
      <TermPicker category="complaint" label="Subjective phrases" onPick={picked} />,
    );
    const group = await screen.findByRole("group", { name: "Subjective phrases" });
    expect(await within(group).findByRole("button", { name: "Fever" })).toBeInTheDocument();
    expect(within(group).queryByRole("button", { name: "Pallor" })).not.toBeInTheDocument();
    expect(within(group).queryByRole("button", { name: "Hiccups" })).not.toBeInTheDocument();
    await userEvent.click(within(group).getByRole("button", { name: "Cough" }));
    expect(picked).toHaveBeenCalledWith("Cough");
  });

  it("narrows as the doctor types, and says so when nothing matches", async () => {
    renderWith(
      "ada.doctor",
      <TermPicker category="complaint" label="Subjective phrases" onPick={vi.fn()} />,
    );
    const group = await screen.findByRole("group", { name: "Subjective phrases" });
    await userEvent.type(within(group).getByRole("textbox"), "head");
    await waitFor(() =>
      expect(within(group).queryByRole("button", { name: "Fever" })).not.toBeInTheDocument(),
    );
    expect(await within(group).findByRole("button", { name: "Headache" })).toBeInTheDocument();
    await userEvent.type(within(group).getByRole("textbox"), "zzz");
    expect(await within(group).findByText("No match. You can still type it.")).toBeInTheDocument();
  });
});

describe("clinical terms screen", () => {
  it("shows every term of a group, switched-off ones marked", async () => {
    renderWith("ngozi.billing", <TermsScreen />);
    expect(await screen.findByText("Fever")).toBeInTheDocument();
    expect(screen.getByText("Hiccups (switched off)")).toBeInTheDocument();
    expect(screen.queryByText("Pallor")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "Examination findings" }));
    expect(await screen.findByText("Pallor")).toBeInTheDocument();
  });

  it("adds a term, refuses an empty one and a repeat", async () => {
    renderWith("ngozi.billing", <TermsScreen />);
    await screen.findByText("Fever");
    await userEvent.click(screen.getByRole("button", { name: "Add term" }));
    expect(await screen.findByText("Write the term.")).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText("Term"), "Nosebleed");
    await userEvent.click(screen.getByRole("button", { name: "Add term" }));
    expect(await screen.findByText("Nosebleed")).toBeInTheDocument();
    expect(terms.some((t) => t.term === "Nosebleed")).toBe(true);

    await userEvent.type(screen.getByLabelText("Term"), "Nosebleed");
    await userEvent.click(screen.getByRole("button", { name: "Add term" }));
    expect(await screen.findByText("That term is already in this group.")).toBeInTheDocument();
  });

  it("switches a term off and back on without deleting it", async () => {
    renderWith("ngozi.billing", <TermsScreen />);
    await userEvent.click(await screen.findByRole("button", { name: "Switch off Fever" }));
    expect(await screen.findByText("Fever (switched off)")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Switch on Fever" }));
    await waitFor(() => expect(terms.find((t) => t.term === "Fever")?.active).toBe(true));
  });

  it("can ask for the missing starter terms", async () => {
    renderWith("ngozi.billing", <TermsScreen />);
    await userEvent.click(
      await screen.findByRole("button", { name: "Add any missing starter terms" }),
    );
    await waitFor(() => expect(termMocks.starterLoaded).toBe(1));
    expect(await screen.findByText("The starter list is already here")).toBeInTheDocument();
  });
});

describe("appendSentence", () => {
  it("starts a sentence list, adds sentences and does not repeat itself", () => {
    expect(appendSentence("", "Take after meals")).toBe("Take after meals");
    expect(appendSentence("Take after meals", "Take at night")).toBe(
      "Take after meals. Take at night",
    );
    expect(appendSentence("Take after meals.", "Take at night")).toBe(
      "Take after meals. Take at night",
    );
    expect(appendSentence("Take after meals. Take at night", "take at night")).toBe(
      "Take after meals. Take at night",
    );
  });
});
