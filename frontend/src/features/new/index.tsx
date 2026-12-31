"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Modal } from "@/components/modal";
import { EventForm } from "@/features/calendar/form";
import { SequenceForm } from "@/features/mail/sequences/form";
import { ContactForm } from "@/features/people/form";
import { TaskForm } from "@/features/tasks/form";
import { clock, weekday } from "@/lib/format";
import { useAddress } from "@/lib/link";
import { DealForm } from "./deal";
import { MailForm } from "./mail";

const NONE = { new: null, contact: null, deal: null, company: null, at: null, draft: null };

/** The windows to make something new. Which one is open stands in the address: ?new=deal */
export function NewThings() {
  const { get, set } = useAddress();
  const router = useRouter();
  const what = get("new");
  const [contact, deal] = [get("contact"), get("deal")];
  const close = () => set(NONE);
  const done = (text: string, link?: string) => {
    close();
    toast.success(text, link ? { action: { label: "Open", onClick: () => router.push(link) } } : undefined);
  };
  const window = (name: string, title: string, note: string | undefined, children: React.ReactNode, wide?: boolean) => (
    <Modal title={title} note={note} open={what === name} onClose={close} wide={wide}>
      {children}
    </Modal>
  );
  return (
    <>
      {window("contact", "Add a person", "Somebody you talk to at a customer.", <ContactForm account={get("company")} onDone={(id) => set({ ...NONE, open: `contact.${id}` })} />, true)}
      {window(
        "deal",
        "Add a deal",
        "Something a customer may buy.",
        <DealForm
          contact={contact}
          onDone={(id, name) => {
            set({ ...NONE, open: `deal.${id}` });
            toast.success(`${name} is in your deals.`);
          }}
        />,
      )}
      {window("mail", "Write a mail", undefined, <MailForm contact={contact} deal={deal} draft={!!get("draft")} onDone={(id) => done("Your mail is out.", `/inbox?folder=sent&mail=${id}`)} />)}
      {window("event", "Plan something", undefined, <EventForm contact={contact} deal={deal} at={get("at")} onDone={(e) => done(`It is planned for ${weekday(e.startsAt)} at ${clock(e.startsAt)}.`, `/calendar?day=${e.startsAt.slice(0, 10)}`)} />, true)}
      {window("task", "Add a task", undefined, <TaskForm contact={contact} deal={deal} onDone={() => done("It is on the list.", "/tasks")} />)}
      {window("sequence", "New sequence", "Steps that run by themselves until somebody answers.", <SequenceForm onDone={(id) => set({ ...NONE, look: "sequences", sequence: id })} />, true)}
    </>
  );
}
