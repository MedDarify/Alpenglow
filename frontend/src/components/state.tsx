import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { messageOf } from "@/lib/problem";

/** Grey shapes where the content will be. */
export const Wait = ({ rows = 1, className }: { rows?: number; className?: string }) => (
  <div role="status" aria-label="Loading" className="grid gap-3">
    {Array.from({ length: rows }, (_, i) => (
      <Skeleton key={i} className={cn("h-11 w-full bg-well", className)} />
    ))}
  </div>
);

export const Trouble = ({ error, again }: { error: unknown; again: () => void }) => (
  <div className="grid justify-items-start gap-3 rounded-2xl border p-5">
    <p role="alert">{messageOf(error)}</p>
    <Button variant="outline" onClick={again}>
      Try again
    </Button>
  </div>
);

/** Nothing is here, and what to do about it. */
export const Empty = ({ title, className, children }: { title: string; className?: string; children?: React.ReactNode }) => (
  <div className={cn("grid content-center justify-items-center gap-1 px-6 py-10 text-center", className)}>
    <p className="font-semibold">{title}</p>
    <div className="max-w-sm text-soft">{children}</div>
  </div>
);

type Part = { title: string; note?: React.ReactNode; right?: React.ReactNode; className?: string; children: React.ReactNode };

const Top = ({ title, note, right }: Pick<Part, "title" | "note" | "right">) => (
  <div className="flex min-h-6 items-start justify-between gap-4">
    <div className="min-w-0">
      <h2 className="text-[0.9375rem] leading-6">{title}</h2>
      {note && <p className="text-soft">{note}</p>}
    </div>
    {right}
  </div>
);

/** A sheet with a thin line around it, for what stands on its own. */
export const Card = ({ title, note, right, className, children, plain }: Part & { plain?: boolean }) => (
  <section aria-label={title} className={cn("flex min-w-0 flex-col rounded-2xl border bg-sheet p-4 sm:p-5", className)}>
    {!plain && <Top {...{ title, note, right }} />}
    {children}
  </section>
);

/** One part of a view under the other, with a line between them that goes from edge to edge. */
export const Section = ({ title, note, right, className, children }: Part) => (
  <section aria-label={title} className={cn("bleed flex min-w-0 flex-col border-t pt-5 pb-6", className)}>
    <Top {...{ title, note, right }} />
    {children}
  </section>
);

/** The top of every view: what it is, one sentence that says how things are, and what can be done. */
export function Head({ title, children, right }: { title: string; children?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3.5">
      <div className="min-w-0">
        <h1 className="text-[1.625rem] leading-[1.15] tracking-[-0.03em]">{title}</h1>
        {children && <p className="mt-1 text-soft">{children}</p>}
      </div>
      {right && <div className="no-print flex flex-wrap items-center gap-2">{right}</div>}
    </header>
  );
}

export const Chip = ({ className, ...rest }: React.ComponentProps<"span">) => (
  <span className={cn("inline-flex h-6 shrink-0 items-center gap-1.5 rounded-md bg-well px-2 text-[0.8125rem] font-medium whitespace-nowrap", className)} {...rest} />
);
