"use client";

import RubberSegment, { type RubberSegmentItem } from "@/components/bits/RubberSegment";
import { useInk } from "@/lib/hooks";

/** A few choices in a row, from React Bits, in the colours of the app. */
export function Segment({ label, items, value, onChange, className }: { label: string; items: RubberSegmentItem[]; value: string; onChange: (value: string) => void; className?: string }) {
  const ink = useInk();
  return <RubberSegment aria-label={label} items={items} value={value} onChange={onChange} trackColor={ink.well} textColor={ink.ink} thumbColor={ink.lit} activeTextColor={ink.ink} radius={10} size="md" className={className} />;
}
