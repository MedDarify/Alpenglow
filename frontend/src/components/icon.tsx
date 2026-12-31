import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { cn } from "cn";

/** One drawing from Hugeicons. What it means is said by the words beside it, or by the label of its button. */
export const Icon = ({ of, className }: { of: IconSvgElement; className?: string }) => <HugeiconsIcon icon={of} strokeWidth={1.7} aria-hidden className={cn("size-[1.125rem] shrink-0", className)} />;
