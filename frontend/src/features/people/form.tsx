"use client";

import { useState } from "react";
import { Field } from "@/components/field";
import { Finish } from "@/components/form";
import { Pick } from "@/components/pick";
import { Input } from "@/components/ui/input";
import { act } from "@/lib/act";
import { errorOf } from "@/lib/problem";
import { useTeam } from "@/lib/team";
import type { Contact, SaveContact, Trade } from "@/lib/types";
import { keys, TRADES } from "@/lib/words";
import { useAccountsQuery, useAddContactMutation, useSaveContactMutation } from "@/store/api";

const FIELDS = ["name", "job", "email", "phone", "zone", "tags", "ownerId", "account", "city", "country", "size"];
const NEW = "new";
/** The time zones of Europe and Morocco, and of the person at the keyboard. */
const zones = () => [...new Set([Intl.DateTimeFormat().resolvedOptions().timeZone, "Africa/Casablanca", ...Intl.supportedValuesOf("timeZone").filter((z) => z.startsWith("Europe/"))])];

/** A new person at a customer, or the changes to one. The company can be made on the way. */
export function ContactForm({ contact: c, account, onDone }: { contact?: Contact; account?: string; onDone: (id: string) => void }) {
  const { me, manager, sellers } = useTeam();
  const { data: accounts = [] } = useAccountsQuery();
  const [add, adding] = useAddContactMutation();
  const [save, saving] = useSaveContactMutation();
  const { isLoading, error } = c ? saving : adding;
  const [d, setD] = useState({
    name: c?.name ?? "",
    job: c?.job ?? "",
    email: c?.email ?? "",
    phone: c?.phone ?? "",
    zone: c?.zone ?? "Europe/Paris",
    tags: c?.tags.join(", ") ?? "",
    ownerId: c?.ownerId ?? (manager ? sellers[0]?.id : me.id),
    accountId: c?.accountId ?? account ?? "",
  });
  const [firm, setFirm] = useState({ name: "", trade: "hotel" as Trade, city: "", country: "", size: "" });
  const put = (x: Partial<typeof d>) => setD((d) => ({ ...d, ...x }));
  const text = (key: "name" | "job" | "email" | "phone" | "tags", label: string, more?: React.ComponentProps<"input"> & { hint?: string }) => {
    const { hint, ...input } = more ?? {};
    return (
      <Field label={label} error={errorOf(error, key)} hint={hint}>
        {(p) => <Input {...p} maxLength={120} value={d[key]} onChange={(e) => put({ [key]: e.target.value })} {...input} />}
      </Field>
    );
  };
  const company = (key: "name" | "city" | "country" | "size", at: string, label: string, more?: React.ComponentProps<"input">) => (
    <Field label={label} error={errorOf(error, at)}>
      {(p) => <Input {...p} required maxLength={80} value={firm[key]} onChange={(e) => setFirm((f) => ({ ...f, [key]: e.target.value }))} {...more} />}
    </Field>
  );

  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const { accountId, ...rest } = d;
        const x: SaveContact = { ...rest, tags: d.tags.split(",").map((t) => t.trim()).filter(Boolean) };
        const made = c ? save({ id: c.id, ...x }) : add({ ...x, ...(accountId === NEW ? { account: { ...firm, size: Number(firm.size) || 0 } } : { accountId }) });
        const page = await made.unwrap().catch(() => null);
        if (!page) return;
        await act({ unwrap: async () => page }, c ? "Saved." : `${page.contact.name} is in your people.`);
        onDone(page.contact.id);
      }}
    >
      {text("name", "Name", { required: true, autoFocus: true })}
      {text("job", "What they do there", { required: true })}
      {text("email", "Email", { type: "email", required: true })}
      {text("phone", "Phone", { type: "tel" })}
      {!c && (
        <Field label="Company" error={d.accountId !== NEW ? errorOf(error, "account") : undefined} className="sm:col-span-2">
          {(p) => <Pick {...p} className="w-full" none="Pick a company" value={d.accountId} onChange={(accountId) => put({ accountId })} options={[{ value: NEW, label: "A new company" }, ...accounts.map((a) => ({ value: a.id, label: `${a.name}, ${a.city}` }))]} />}
        </Field>
      )}
      {!c && d.accountId === NEW && (
        <div className="grid gap-4 rounded-xl bg-well p-4 sm:col-span-2 sm:grid-cols-2">
          {company("name", "account", "Name of the company")}
          <Field label="What it is">{(p) => <Pick id={p.id} className="w-full" value={firm.trade} onChange={(trade) => trade && setFirm((f) => ({ ...f, trade }))} options={keys(TRADES).map((k) => ({ value: k, label: TRADES[k].label }))} />}</Field>
          {company("city", "city", "Town")}
          {company("country", "country", "Country")}
          {company("size", "size", "People there, about", { inputMode: "numeric" })}
        </div>
      )}
      <Field label="Their time zone" error={errorOf(error, "zone")}>
        {(p) => <Pick {...p} className="w-full" value={d.zone} onChange={(zone) => zone && put({ zone })} options={[...new Set([d.zone, ...zones()])].map((z) => ({ value: z, label: z.split("/").pop()!.replaceAll("_", " ") }))} />}
      </Field>
      <Field label="Looked after by" error={errorOf(error, "ownerId")}>
        {(p) => (manager ? <Pick {...p} className="w-full" value={d.ownerId} onChange={(ownerId) => ownerId && put({ ownerId })} options={sellers.map((s) => ({ value: s.id, label: s.name }))} /> : <p id={p.id} className="py-2">{me.name}</p>)}
      </Field>
      <div className="sm:col-span-2">{text("tags", "Good to know", { hint: "A few words, with commas between them: Prefers calls, Met at the fair", placeholder: "Prefers calls" })}</div>
      <div className="sm:col-span-2">
        <Finish error={error} fields={FIELDS} busy={isLoading} ready={!!c || !!d.accountId}>
          {c ? "Save" : "Add the person"}
        </Finish>
      </div>
    </form>
  );
}
