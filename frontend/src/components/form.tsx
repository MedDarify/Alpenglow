"use client";

import { Button } from "@/components/ui/button";
import { otherError } from "@/lib/problem";

/** The end of every form: what went wrong and belongs to no field, and the button that does it. */
export function Finish({ error, fields, busy, ready = true, onBack, children }: { error?: unknown; fields: string[]; busy: boolean; ready?: boolean; onBack?: () => void; children: React.ReactNode }) {
  const wrong = otherError(error, fields);
  return (
    <div className="flex flex-wrap items-center gap-2 pt-1">
      {wrong && (
        <p role="alert" className="mb-1 w-full text-sm text-warn-ink">
          {wrong}
        </p>
      )}
      <Button type="submit" disabled={busy || !ready}>
        {children}
      </Button>
      {onBack && (
        <Button type="button" variant="ghost" onClick={onBack}>
          Cancel
        </Button>
      )}
    </div>
  );
}
