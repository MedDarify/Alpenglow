import type { Metadata } from "next";
import { MailView } from "@/features/mail";

export const metadata: Metadata = { title: "Mail" };

export default function Page() {
  return <MailView />;
}
