import { HospitalDetail } from "@/components/platform/hospital-detail";

export default async function HospitalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <HospitalDetail id={id} />;
}
