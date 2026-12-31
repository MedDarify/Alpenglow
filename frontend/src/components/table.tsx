import { cn } from "cn";

/** A list with columns that runs from one edge of the view to the other. The cells at the ends keep the space of the view. */
export const Table = ({ label, head, children }: { label: string; head: React.ReactNode; children: React.ReactNode }) => (
  <table aria-label={label} className="come -mx-(--pad) w-[calc(100%+var(--pad)*2)] border-separate border-spacing-0 border-t [&_td:first-child]:pl-(--pad) [&_td:last-child]:pr-(--pad) [&_th:first-child]:pl-(--pad) [&_th:last-child]:pr-(--pad)">
    <thead className="text-left text-[0.8125rem] text-soft">
      <tr>{head}</tr>
    </thead>
    <tbody>{children}</tbody>
  </table>
);

export const Line = ({ className, ...rest }: React.ComponentProps<"tr">) => <tr className={cn("group cursor-pointer", className)} {...rest} />;
export const Cell = ({ className, ...rest }: React.ComponentProps<"td">) => <td className={cn("h-13 border-t border-line py-1.5 pr-5 align-middle transition-colors group-hover:bg-well/70 group-data-now:bg-picked", className)} {...rest} />;
