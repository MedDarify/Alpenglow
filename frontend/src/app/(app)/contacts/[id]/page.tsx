import type { Metadata } from "next";
import { Person } from "@/features/people/person";

export const metadata: Metadata = { title: "Person" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <Person id={(await params).id} />;
}
