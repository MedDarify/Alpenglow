import type { Metadata } from "next";
import { SignPage } from "@/features/quote/sign";

// The link is a secret. No search machine should know it, and no other site should learn it.
export const metadata: Metadata = { title: "A quote for you", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  return <SignPage token={(await params).token} />;
}
