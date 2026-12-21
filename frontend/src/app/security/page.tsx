import type { Metadata } from "next";

import { SecurityPage } from "@/components/marketing/security-page";

export const metadata: Metadata = {
  title: "Security and data protection | EMR",
  description:
    "How the system protects patient information: two-step sign-in, role-based access, an audit log nobody can edit, separation between hospitals, patient rights under the Nigeria Data Protection Act 2023, and what your hospital remains responsible for.",
};

export default function Security() {
  return <SecurityPage />;
}
