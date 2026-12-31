import type { Metadata } from "next";
import { DealView } from "@/features/deal";

export const metadata: Metadata = { title: "Deal" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <DealView id={(await params).id} />;
}
