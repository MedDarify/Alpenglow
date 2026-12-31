import { cn } from "cn";
import { Caveat } from "next/font/google";
import { eur, long } from "@/lib/format";
import { exact, net } from "@/lib/sum";
import type { Quote } from "@/lib/types";

const hand = Caveat({ subsets: ["latin", "latin-ext"], weight: "600", display: "swap" });

export type OnPaper = {
  company: string;
  customer: string;
  signer: string;
  seller: string;
  /** The deal and the version, such as "1303-3". Only we have it. */
  number?: string;
  quote: Pick<Quote, "version" | "state" | "lines" | "discountBp" | "terms" | "validUntil" | "madeAt" | "signedName" | "signedAt">;
};

function Sign({ of, name, note }: { of: string; name?: string | null; note?: string }) {
  return (
    <div className="flex-1">
      <p className={cn("flex h-[2.6em] items-end border-b border-ink/50 pb-[0.1em]", name && `${hand.className} text-[1.85em] leading-none h-[1.4em]`)}>{name}</p>
      <p className="mt-[0.5em] text-[0.8em] text-soft">
        For {of}
        {note && `, ${note}`}
      </p>
    </div>
  );
}

/** The quote as a sheet of A4, the same as the PDF. Paper stays white at night. */
export function Paper({ company, customer, signer, seller, number, quote: q, className }: OnPaper & { className?: string }) {
  const { full, off, total } = net(q.lines, q.discountBp);
  const facts = [
    number ? ["Number", number] : ["Version", String(q.version)],
    ["Date", long(q.madeAt)],
    ["Valid until", q.validUntil ? long(q.validUntil) : "no day yet"],
  ];
  return (
    <article aria-label={`Quote for ${customer}`} className={cn("paper @container w-full bg-sheet text-ink print:shadow-none", className)}>
      <div className="flex min-h-[141.4cqw] flex-col p-[max(1.25rem,8cqw)] text-[clamp(0.6875rem,2.05cqw,0.9375rem)] leading-[1.5] print:min-h-[29.6cm] print:p-[1.8cm] print:text-[11pt]">
        <div className="flex items-start justify-between gap-6">
          <h2 className="text-[2em] leading-[1.1] tracking-[-0.035em]">Quote for {customer}</h2>
          <p className="pt-[0.35em] text-[1.1em] font-semibold tracking-[-0.02em]">{company}</p>
        </div>
        <p className="mt-[0.8em] text-soft">
          Made for {signer} by {seller}. Prices are without tax.
        </p>
        <dl className="mt-[1.8em] flex flex-wrap gap-x-[2.4em] gap-y-[0.8em]">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt className="text-[0.85em] text-soft">{k}</dt>
              <dd className="font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        <table className="mt-[2em] w-full">
          <thead className="text-left text-[0.85em] text-soft">
            <tr className="[&>th]:pb-[0.5em] [&>th]:font-normal">
              <th>What you get</th>
              <th className="text-right">How many</th>
              <th className="pl-[1em] text-right @max-md:hidden">Each</th>
              <th className="pl-[1em] text-right">Together</th>
            </tr>
          </thead>
          <tbody className="[&_td]:border-t [&_td]:border-line [&_td]:py-[0.6em] [&_td]:align-top">
            {q.lines.map((l, i) => (
              <tr key={i} className="break-inside-avoid">
                <td>
                  <span className="font-medium">{l.name || "No name yet"}</span>
                  {l.detail && <span className="block text-[0.85em] text-soft">{l.detail}</span>}
                </td>
                <td className="text-right">{l.qty}</td>
                <td className="pl-[1em] text-right @max-md:hidden">{eur(l.cents)}</td>
                <td className="pl-[1em] text-right">{eur(l.qty * l.cents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="mt-[0.4em] ml-auto grid w-full max-w-[22em] gap-[0.35em] border-t border-ink/60 pt-[0.8em]">
          {off > 0 && (
            <>
              <div className="flex justify-between text-soft">
                <dt>Before the discount</dt>
                <dd>{eur(full)}</dd>
              </div>
              <div className="flex justify-between text-soft">
                <dt>{exact(q.discountBp)} off</dt>
                <dd>-{eur(off)}</dd>
              </div>
            </>
          )}
          <div className="flex items-baseline justify-between text-[1.25em] font-semibold tracking-[-0.02em]">
            <dt>To pay</dt>
            <dd>{eur(total)}</dd>
          </div>
        </dl>
        <section className="mt-[2.4em] break-inside-avoid">
          <h3 className="text-[1em]">Terms</h3>
          <p className="mt-[0.3em] break-words whitespace-pre-line">{q.terms}</p>
        </section>
        <div className="mt-auto flex break-inside-avoid gap-[2em] pt-[4em]">
          <Sign of={customer} name={q.signedName} note={q.signedAt ? long(q.signedAt) : undefined} />
          <Sign of={company} name={q.state === "done" ? seller : null} />
        </div>
      </div>
    </article>
  );
}
