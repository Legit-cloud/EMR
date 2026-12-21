"use client";

import { CheckCircle, XCircle } from "@phosphor-icons/react";

import { Banner } from "@/components/ui/banner";
import { Card } from "@/components/ui/card";
import { Loading } from "@/components/ui/skeleton";
import { StatusPill } from "@/components/ui/status-pill";
import { ago, deviceOf, formatDate, useHospitalSignIns, useMySignIns } from "@/lib/platform";

import { Quiet } from "./parts";

type Row = {
  id: string;
  occurred_at: string;
  succeeded: boolean;
  ip_address: string | null;
  location: string;
  user_agent: string;
  person?: string;
};

const OK = { label: "Signed in", tone: "green", icon: CheckCircle } as const;
const FAILED = { label: "Failed", tone: "pink", icon: XCircle } as const;

function SignInTable({ rows, withPerson }: { rows: Row[]; withPerson?: boolean }) {
  if (rows.length === 0) return <Quiet>No sign-ins yet.</Quiet>;
  return (
    <div className="overflow-x-auto">
      <table className="text-body w-full text-left">
        <thead>
          <tr className="text-label-caps text-ink-500 uppercase">
            {withPerson && <th className="py-2 pr-4 font-semibold">Person</th>}
            <th className="py-2 pr-4 font-semibold">When</th>
            <th className="py-2 pr-4 font-semibold">Result</th>
            <th className="py-2 pr-4 font-semibold">Where from</th>
            <th className="py-2 pr-4 font-semibold">Device</th>
          </tr>
        </thead>
        <tbody className="divide-line divide-y">
          {rows.map((r) => (
            <tr key={r.id}>
              {withPerson && <td className="text-ink-900 py-2 pr-4">{r.person}</td>}
              <td
                className="text-ink-900 py-2 pr-4 whitespace-nowrap"
                title={formatDate(r.occurred_at)}
              >
                {ago(r.occurred_at)}
              </td>
              <td className="py-2 pr-4">
                <StatusPill status={r.succeeded ? OK : FAILED} />
              </td>
              <td className="text-ink-900 py-2 pr-4">
                {r.location || "Place not known"}
                {r.ip_address && <span className="text-small text-ink-500"> · {r.ip_address}</span>}
              </td>
              <td className="text-ink-700 py-2 pr-4">{deviceOf(r.user_agent)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function MySignIns() {
  const sign = useMySignIns();
  return (
    <Card title="Your recent sign-ins">
      <p className="text-small text-ink-500">
        If you do not recognise one, change your password straight away.
      </p>
      {sign.isError ? (
        <Banner tone="danger" title="Your sign-ins could not be loaded." />
      ) : !sign.data ? (
        <Loading label="Loading sign-ins">{null}</Loading>
      ) : (
        <SignInTable rows={sign.data} />
      )}
    </Card>
  );
}

export function HospitalSignIns({ id }: { id: string }) {
  const sign = useHospitalSignIns(id);
  return (
    <Card title="Recent sign-ins at this hospital">
      <p className="text-small text-ink-500">
        Who signed in, when, from where and on what device. Nothing about patients.
      </p>
      {sign.isError ? (
        <Banner tone="danger" title="The sign-ins could not be loaded." />
      ) : !sign.data ? (
        <Loading label="Loading sign-ins">{null}</Loading>
      ) : (
        <SignInTable rows={sign.data} withPerson />
      )}
    </Card>
  );
}
