import type { Metadata } from "next";

import { DataProtectionPage } from "@/components/marketing/data-protection-page";

export const metadata: Metadata = {
  title: "Data protection and privacy statement | EMR",
  description:
    "How personal data and health information are processed, protected and kept, the rights of patients and staff, and how to exercise them, under the Nigeria Data Protection Act 2023.",
};

export default function DataProtection() {
  return <DataProtectionPage />;
}
