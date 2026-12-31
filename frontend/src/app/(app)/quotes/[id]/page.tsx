import type { Metadata } from "next";
import { QuoteView } from "@/features/quote";

export const metadata: Metadata = { title: "Quote" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <QuoteView id={(await params).id} />;
}
