"use client";

import NumberFlow, { type Format } from "@number-flow/react";

const EUROS: Format = { style: "currency", currency: "EUR", maximumFractionDigits: 0 };
const CENTS: Format = { style: "currency", currency: "EUR", minimumFractionDigits: 2 };
const SHORT: Format = { style: "currency", currency: "EUR", notation: "compact", maximumSignificantDigits: 3, minimumSignificantDigits: 1 };

/** A sum of money whose digits roll to the new amount when the filter or the world changes. `exact` shows cents when there are some. */
export function Money({ cents, short, exact, className }: { cents: number; short?: boolean; exact?: boolean; className?: string }) {
  const all = exact && cents % 100 !== 0;
  return <NumberFlow value={all ? cents / 100 : Math.round(cents / 100)} format={short ? SHORT : all ? CENTS : EUROS} locales="en-US" className={className} />;
}
export const Count = ({ value, suffix, className }: { value: number; suffix?: string; className?: string }) => <NumberFlow value={value} suffix={suffix} locales="en-US" className={className} />;
