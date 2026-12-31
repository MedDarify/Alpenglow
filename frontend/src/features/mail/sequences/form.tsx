"use client";

import { Add01Icon, Delete02Icon } from "@hugeicons/core-free-icons";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Field } from "@/components/field";
import { Finish } from "@/components/form";
import { Icon } from "@/components/icon";
import { Pick } from "@/components/pick";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { errorOf } from "@/lib/problem";
import type { NewStep } from "@/lib/types";
import { keys, STEPS } from "@/lib/words";
import { useAddSequenceMutation } from "@/store/api";

type Row = NewStep & { key: number };
let last = 0;
const row = (day: number, kind: NewStep["kind"], title = "", text = ""): Row => ({ key: ++last, day, kind, title, titleB: null, text });

/** A first idea to change, not an empty page. */
const start = () => [row(0, "email", "Water at {company}", "Hello {name},\n\nwe talked some time ago about water at {company}. Has anything changed since then?"), row(3, "call", "Call {name}"), row(7, "email", "One last question", "Hello {name},\n\nshall I ask again in spring, or is this done for you?")];

export function SequenceForm({ onDone }: { onDone: (id: string) => void }) {
  const [save, { isLoading, error }] = useAddSequenceMutation();
  const [name, setName] = useState("");
  const [steps, setSteps] = useState(start);
  const put = (key: number, change: Partial<Row>) => setSteps((all) => all.map((s) => (s.key === key ? { ...s, ...change } : s)));
  return (
    <form
      className="grid gap-5"
      onSubmit={async (e) => {
        e.preventDefault();
        const made = await save({ name, steps: steps.map(({ day, kind, title, titleB, text }) => ({ day, kind, title, titleB, text })) })
          .unwrap()
          .catch(() => null);
        if (made) onDone(made.sequence.id);
      }}
    >
      <Field label="Name" error={errorOf(error, "name")}>
        {(p) => <Input {...p} required autoFocus maxLength={60} placeholder="Schools before summer" value={name} onChange={(e) => setName(e.target.value)} />}
      </Field>
      <div>
        <p className="text-soft">
          Write {"{name}"} and {"{company}"} where they belong, and everybody reads their own.
        </p>
        <ol className="mt-3 grid">
          <AnimatePresence initial={false}>
            {steps.map((s, i) => (
              <motion.li key={s.key} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden border-t first:border-0">
                <div className="grid gap-2.5 py-4">
                  <div className="flex items-center gap-2">
                    <span className="text-soft">On working day</span>
                    <Input aria-label={`Day of step ${i + 1}`} inputMode="numeric" className="h-9 w-14 text-center" value={s.day} onChange={(e) => put(s.key, { day: Math.min(90, Number(e.target.value.replace(/\D/g, ""))) })} />
                    <Pick label={`Kind of step ${i + 1}`} look="bar" value={s.kind} onChange={(kind) => kind && put(s.key, { kind })} options={keys(STEPS).map((k) => ({ value: k, label: STEPS[k].label }))} />
                    <Button type="button" variant="ghost" size="icon-sm" className="ml-auto text-soft hover:text-warn-ink" aria-label={`Take step ${i + 1} out`} disabled={steps.length < 2} onClick={() => setSteps(steps.filter((x) => x.key !== s.key))}>
                      <Icon of={Delete02Icon} className="size-4" />
                    </Button>
                  </div>
                  <Input aria-label={s.kind === "email" ? `Subject of step ${i + 1}` : `What to do in step ${i + 1}`} required maxLength={120} placeholder={s.kind === "email" ? "Subject" : "What to do"} value={s.title} onChange={(e) => put(s.key, { title: e.target.value })} />
                  {s.kind === "email" && (
                    <>
                      <Input aria-label={`Second subject of step ${i + 1}`} maxLength={120} placeholder="A second subject to compare, if you like. Half of the people get it." value={s.titleB ?? ""} onChange={(e) => put(s.key, { titleB: e.target.value || null })} />
                      <Textarea aria-label={`Text of step ${i + 1}`} required rows={4} maxLength={4000} placeholder="The mail" value={s.text} onChange={(e) => put(s.key, { text: e.target.value })} />
                    </>
                  )}
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
        <Button type="button" variant="outline" size="sm" disabled={steps.length >= 12} onClick={() => setSteps([...steps, row(Math.min(90, (steps.at(-1)?.day ?? 0) + 3), "email")])}>
          <Icon of={Add01Icon} />
          Add a step
        </Button>
        {errorOf(error, "steps") && (
          <p role="alert" className="mt-3 text-warn-ink">
            {errorOf(error, "steps")}
          </p>
        )}
      </div>
      <Finish error={error} fields={["name", "steps"]} busy={isLoading}>
        Make the sequence
      </Finish>
    </form>
  );
}
