"use client";

import { Card } from "@/components/ui/card";
import { Loading } from "@/components/ui/skeleton";
import { formatDate, useActivity } from "@/lib/platform";

const WORDS: Record<string, string> = {
  "organisation.switch_off": "switched off",
  "organisation.switch_on": "switched on",
  "organisation.provision": "added",
  "organisation.resend_invite": "resent an invitation to",
  "organisation.note": "added a note on",
  "organisation.subscription": "changed the subscription of",
  "plan.create": "created the plan",
  "plan.update": "changed the plan",
  "announcement.publish": "published the announcement",
  "announcement.end": "ended the announcement",
};

/** Actions taken from the console, newest first, each with who did it and why. */
export function ActivityList({ hospital }: { hospital?: string }) {
  const activity = useActivity(hospital);
  if (!activity.data) return <Loading label="Loading activity">{null}</Loading>;
  if (activity.data.length === 0) {
    return <p className="text-body-regular text-ink-600">Nothing has been done yet.</p>;
  }
  return (
    <ul className="divide-line flex flex-col divide-y">
      {activity.data.map((a) => (
        <li key={a.id} className="flex flex-col gap-1 py-3 first:pt-0">
          <p className="text-body text-ink-900">
            <span className="font-semibold">{a.actor}</span> {WORDS[a.what] ?? a.what}{" "}
            <span className="font-semibold">{String(a.details.name ?? "a hospital")}</span>
          </p>
          {a.reason && <p className="text-body-regular text-ink-600">Reason: {a.reason}</p>}
          <span className="text-small text-ink-500">{formatDate(a.occurred_at)}</span>
        </li>
      ))}
    </ul>
  );
}

export function ActivityScreen() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-page-title text-ink-900">Activity</h1>
        <p className="text-body-regular text-ink-600">
          Everything the platform team has done to a hospital. This record cannot be edited.
        </p>
      </div>
      <Card>
        <ActivityList />
      </Card>
    </div>
  );
}
