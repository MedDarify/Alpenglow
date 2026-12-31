"use client";

import { AnimatePresence, motion } from "motion/react";
import { createPortal } from "react-dom";
import { useReady } from "@/lib/hooks";

/** A dark bar that comes up from below while there is something to decide. On a phone it stands above the menu. */
export function Rise({ show, label, children }: { show: boolean; label: string; children: React.ReactNode }) {
  if (!useReady()) return null;
  return createPortal(
    <AnimatePresence>
      {show && (
        <motion.div
          role="toolbar"
          aria-label={label}
          className="fixed inset-x-0 bottom-24 z-40 mx-auto flex w-fit max-w-[calc(100vw-1.5rem)] items-center gap-2 rounded-2xl bg-[#141824] p-2 text-white shadow-lift ring-1 ring-white/14 lg:bottom-6"
          initial={{ y: 90, opacity: 0, scale: 0.94 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 70, opacity: 0, scale: 0.96, transition: { duration: 0.18 } }}
          transition={{ type: "spring", duration: 0.45, bounce: 0.2 }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
