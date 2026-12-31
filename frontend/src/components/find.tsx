import { Cancel01Icon, Search01Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { Icon } from "@/components/icon";

/** Finds in what is on the page. */
export const Find = ({ value, onChange, label, className }: { value: string; onChange: (v: string) => void; label: string; className?: string }) => (
  <label className={cn("flex h-9 items-center gap-2 rounded-lg border border-ink/12 bg-sheet pr-1 pl-2.5 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50", className)}>
    <Icon of={Search01Icon} className="size-4 text-soft" />
    <input type="search" aria-label={label} placeholder={label} value={value} onChange={(e) => onChange(e.target.value)} className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-soft max-sm:text-base [&::-webkit-search-cancel-button]:hidden" />
    {value && (
      <button type="button" aria-label="Clear the search" onClick={() => onChange("")} className="grid size-7 shrink-0 place-items-center rounded-md text-soft outline-none hover:bg-well hover:text-ink focus-visible:ring-3 focus-visible:ring-ring/50">
        <Icon of={Cancel01Icon} className="size-3.5" />
      </button>
    )}
  </label>
);
