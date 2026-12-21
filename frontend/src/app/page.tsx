import type { Metadata } from "next";

import { Landing } from "@/components/marketing/landing";

export const metadata: Metadata = {
  title: "EMR: patient records and hospital management in one place",
  description:
    "One system for the clinical record and the running of your clinic or hospital: appointments, prescribing, lab, wards, billing and accounts.",
};

export default function Home() {
  return <Landing />;
}
