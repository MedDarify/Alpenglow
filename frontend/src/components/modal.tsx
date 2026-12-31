"use client";

import { cn } from "cn";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

/** A window in the middle, for one thing at a time. */
export function Modal({ title, note, open, onClose, wide, children }: { title: string; note?: React.ReactNode; open: boolean; onClose: () => void; wide?: boolean; children: React.ReactNode }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={cn("no-bar max-h-[calc(100svh-2rem)] gap-5 overflow-y-auto overscroll-contain sm:p-6", wide ? "sm:max-w-2xl" : "sm:max-w-md")}>
        <div className="pr-8">
          <DialogTitle className="text-xl leading-tight font-semibold tracking-[-0.025em]">{title}</DialogTitle>
          {note && <DialogDescription className="mt-1 text-sm text-soft">{note}</DialogDescription>}
        </div>
        {children}
      </DialogContent>
    </Dialog>
  );
}
