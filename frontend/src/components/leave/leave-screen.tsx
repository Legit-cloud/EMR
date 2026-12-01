"use client";

import { useQuery } from "@tanstack/react-query";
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
import { formatDate } from "@/lib/format";
import { usePermissions } from "@/lib/permissions";
import { useMe } from "@/lib/session";

type Leave = Schemas["LeaveRequest"];
type LeaveType = Schemas["LeaveTypeEnum"];

const TYPES: [LeaveType, string][] = [
  ["annual", "Annual leave"],
  ["sick", "Sick leave"],
  ["maternity", "Maternity leave"],
  ["paternity", "Paternity leave"],
  ["compassionate", "Compassionate leave"],
  ["study", "Study leave"],
  ["unpaid", "Unpaid leave"],
  ["other", "Other"],
];
const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-900",
  approved: "bg-emerald-50 text-emerald-900",
  rejected: "bg-red-100 text-red-900",
  cancelled: "bg-slate-100 text-slate-700",
};

/** Time off. Everyone asks for leave and sees their own; HR, administrators and the clinical
 * director see everyone's and decide. The API decides who may do what. */
export function LeaveScreen() {
  const me = useMe();
  const permissions = usePermissions();
  const canDecide = permissions.hasRole("hr", "tenant_admin", "clinical_director");
  const [mineOnly, setMineOnly] = useState(false);
  const [asking, setAsking] = useState(false);
  const [deciding, setDeciding] = useState<{ leave: Leave; approve: boolean } | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const query = useQuery({
    queryKey: ["leave", mineOnly],
    queryFn: () =>
      unwrap(
        api.GET("/api/staff/leave/", {
          params: { query: { mine: mineOnly ? "true" : undefined, page_size: "100" } },
        }),
      ),
  });
  const rows = query.data?.results;
  const load = () => query.refetch();

  async function cancel(leave: Leave) {
    const { error } = await api.POST("/api/staff/leave/{id}/cancel/", {
      params: { path: { id: leave.id } },
    });
    if (error) return setMessage({ tone: "error", text: apiError(error).message });
    setMessage({ tone: "success", text: "Leave request cancelled." });
    load();
  }

  if (query.isError) return <LoadFailed what="Leave requests" onRetry={load} />;
  if (!rows) return <Loading />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Leave</h1>
        <div className="flex gap-2">
          {canDecide && (
            <Button variant="secondary" onClick={() => setMineOnly(!mineOnly)}>
              {mineOnly ? "Show everyone" : "Show only mine"}
            </Button>
          )}
          <Button onClick={() => setAsking(true)}>Request leave</Button>
        </div>
      </div>
      <div aria-live="polite">{message && <Notice tone={message.tone} title={message.text} />}</div>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Leave requests</caption>
          <thead className="bg-slate-50 text-slate-700">
            <tr>
              <th scope="col" className="p-3">
                Who
              </th>
              <th scope="col" className="p-3">
                Type
              </th>
              <th scope="col" className="p-3">
                From
              </th>
              <th scope="col" className="p-3">
                To
              </th>
              <th scope="col" className="p-3">
                Days
              </th>
              <th scope="col" className="p-3">
                Status
              </th>
              <th scope="col" className="p-3">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="p-4 text-slate-600">
                  No leave requests yet.
                </td>
              </tr>
            )}
            {rows.map((leave) => (
              <tr key={leave.id} data-testid="leave-row" className="border-t border-slate-100">
                <td className="p-3 font-medium">{leave.staff_name}</td>
                <td className="p-3">{leave.leave_type_label}</td>
                <td className="p-3">{formatDate(leave.start_date)}</td>
                <td className="p-3">{formatDate(leave.end_date)}</td>
                <td className="p-3">{leave.days}</td>
                <td className="p-3">
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-semibold capitalize ${STATUS_STYLE[leave.status] ?? ""}`}
                  >
                    {leave.status}
                  </span>
                  {leave.decision_note && (
                    <p className="mt-1 text-xs text-slate-600">{leave.decision_note}</p>
                  )}
                </td>
                <td className="flex flex-wrap gap-2 p-3">
                  {canDecide && leave.status === "pending" && (
                    <>
                      <Button onClick={() => setDeciding({ leave, approve: true })}>Approve</Button>
                      <Button
                        variant="secondary"
                        onClick={() => setDeciding({ leave, approve: false })}
                      >
                        Reject
                      </Button>
                    </>
                  )}
                  {(leave.status === "pending" || leave.status === "approved") &&
                    leave.staff_user === me.id && (
                      <Button variant="secondary" onClick={() => cancel(leave)}>
                        Cancel
                      </Button>
                    )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <RequestDialog
        open={asking}
        onClose={() => setAsking(false)}
        onDone={() => {
          setAsking(false);
          setMessage({ tone: "success", text: "Leave requested. You will get an email." });
          load();
        }}
      />
      <DecisionDialog
        target={deciding}
        onClose={() => setDeciding(null)}
        onDone={(text) => {
          setDeciding(null);
          setMessage({ tone: "success", text });
          load();
        }}
      />
    </div>
  );
}

function RequestDialog({
  open,
  onClose,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  return (
    <Dialog open={open} title="Request leave" onClose={onClose}>
      {open && <RequestForm onClose={onClose} onDone={onDone} />}
    </Dialog>
  );
}

function RequestForm({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({
    leave_type: "annual" as LeaveType,
    start_date: "",
    end_date: "",
    reason: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function submit(event: FormEvent) {
    event.preventDefault();
    const { error } = await api.POST("/api/staff/leave/", { body: form });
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
          label="Type of leave"
          value={form.leave_type}
          onChange={(e) => setForm({ ...form, leave_type: e.target.value as LeaveType })}
          error={errors.leave_type}
        >
          {TYPES.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <Field
          label="First day away"
          type="date"
          required
          value={form.start_date}
          onChange={(e) => setForm({ ...form, start_date: e.target.value })}
          error={errors.start_date}
        />
        <Field
          label="Last day away"
          type="date"
          required
          value={form.end_date}
          min={form.start_date}
          onChange={(e) => setForm({ ...form, end_date: e.target.value })}
          error={errors.end_date}
        />
        <TextArea
          label="Reason (optional)"
          value={form.reason}
          onChange={(e) => setForm({ ...form, reason: e.target.value })}
          error={errors.reason}
        />
        {errors.non_field_errors && <Notice tone="error" title={errors.non_field_errors} />}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!form.start_date || !form.end_date}>
            Send request
          </Button>
        </div>
      </form>
    </>
  );
}

function DecisionDialog({
  target,
  onClose,
  onDone,
}: {
  target: { leave: Leave; approve: boolean } | null;
  onClose: () => void;
  onDone: (text: string) => void;
}) {
  return (
    <Dialog
      open={target !== null}
      title={`${target?.approve ? "Approve" : "Reject"} leave: ${target?.leave.staff_name ?? ""}`}
      onClose={onClose}
    >
      {target && (
        <DecisionForm
          key={target.leave.id + String(target.approve)}
          target={target}
          onClose={onClose}
          onDone={onDone}
        />
      )}
    </Dialog>
  );
}

function DecisionForm({
  target,
  onClose,
  onDone,
}: {
  target: { leave: Leave; approve: boolean };
  onClose: () => void;
  onDone: (text: string) => void;
}) {
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const path = { id: target.leave.id };
    const { error: failure } = target.approve
      ? await api.POST("/api/staff/leave/{id}/approve/", { params: { path }, body: { note } })
      : await api.POST("/api/staff/leave/{id}/reject/", { params: { path }, body: { note } });
    if (failure) return setError(apiError(failure).message);
    onDone(target.approve ? "Leave approved." : "Leave rejected.");
  }

  return (
    <>
      <form onSubmit={submit} className="flex flex-col gap-3">
        {error && <Notice tone="error" title={error} />}
        <p className="text-sm text-slate-700">
          {target.leave.leave_type_label}, {formatDate(target.leave.start_date)} to{" "}
          {formatDate(target.leave.end_date)} ({target.leave.days} days). They will be told by
          email.
        </p>
        <TextArea
          label="Note (optional)"
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
        />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant={target.approve ? "primary" : "danger"}>
            {target.approve ? "Approve" : "Reject"}
          </Button>
        </div>
      </form>
    </>
  );
}
