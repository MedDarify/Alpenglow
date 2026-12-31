import type { Metadata } from "next";
import { Company } from "@/features/people/company";

export const metadata: Metadata = { title: "Company" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <Company id={(await params).id} />;
}
