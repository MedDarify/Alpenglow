"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Field } from "@/components/field";
import { Finish } from "@/components/form";
import { Input } from "@/components/ui/input";
import { openNew } from "@/lib/act";
import { errorOf } from "@/lib/problem";
import { useEnterMutation, useSamplesQuery } from "@/store/api";
import { Peaks } from "./peaks";
import { Samples } from "./samples";
import { Top } from "./top";

/** Only a path of this site. "//somewhere.com" would be another one. */
export const inside = (next: string | null) => (next && /^\/(?![/\\])/.test(next) ? next : "/");

export function SignIn() {
  const next = useSearchParams().get("next");
  const { data: samples = [] } = useSamplesQuery();
  const [enter, { isLoading, isSuccess, error }] = useEnterMutation();
  const [form, setForm] = useState({ email: "", password: "" });
  const busy = isLoading || isSuccess;

  async function go({ email, password }: typeof form) {
    setForm({ email, password });
    const ok = await enter({ email, password })
      .unwrap()
      .catch(() => null);
    if (ok) openNew(inside(next));
  }

  return (
    <div className="grid min-h-dvh bg-sheet lg:grid-cols-[minmax(0,34rem)_1fr]">
      <div className="flex flex-col px-4 sm:px-10">
        <Top />
        <main className="mx-auto my-auto w-full max-w-[23rem] py-10">
          <h1 className="text-[1.875rem] leading-tight tracking-[-0.04em]">Welcome back</h1>
          <p className="mt-1.5 text-base text-soft">Sign in to see who needs you today.</p>
          <form
            className="mt-7 grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void go(form);
            }}
          >
            <Field label="Email" error={errorOf(error, "email")}>
              {(p) => <Input {...p} type="email" autoComplete="username" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}
            </Field>
            <Field label="Password" error={errorOf(error, "password")}>
              {(p) => <Input {...p} type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />}
            </Field>
            <Finish error={error} fields={["email", "password"]} busy={busy}>
              Sign in
            </Finish>
          </form>
          {!!samples.length && (
            <section aria-labelledby="samples" className="mt-8 border-t pt-5">
              <h2 id="samples" className="text-sm font-normal tracking-normal text-soft">
                Or look around as one of them
              </h2>
              <Samples all={samples} busy={busy} onPick={go} className="-mx-2.5 mt-1.5" />
            </section>
          )}
        </main>
      </div>
      <Peaks light={100} tall className="size-full max-lg:hidden" />
    </div>
  );
}
