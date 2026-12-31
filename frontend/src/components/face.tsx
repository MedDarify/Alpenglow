import { UserIcon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { Icon } from "@/components/icon";
import { faceOf, markOf, tintOf } from "@/lib/face";

/** The drawn face of a person. The name stands beside it or is read out by what is around it. */
export function Face({ name, className }: { name: string; className?: string }) {
  return (
    <span aria-hidden className={cn("inline-block size-8 shrink-0 overflow-hidden rounded-full", className)} style={{ background: tintOf(name) }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a drawing of six kilobytes, nothing to make smaller */}
      <img src={faceOf(name)} alt="" draggable={false} className="size-full" />
    </span>
  );
}

/** Nobody, or somebody who is not in the team any more. */
export const NoFace = ({ className }: { className?: string }) => (
  <span aria-hidden className={cn("inline-grid size-8 shrink-0 place-items-center rounded-full bg-well text-soft", className)}>
    <Icon of={UserIcon} className="size-1/2" />
  </span>
);

const SHAPE: Record<number, React.ReactNode> = {
  0: (
    <>
      <circle cx="12" cy="12" r="7" />
      <path d="M12 5a7 7 0 0 1 0 14z" fill="#fff" opacity=".45" />
    </>
  ),
  1: <path d="M12 4c4 0 4 4 4 4s4 0 4 4-4 4-4 4 0 4-4 4-4-4-4-4-4 0-4-4 4-4 4-4 0-4 4-4z" />,
  2: <path d="M5 19V9l7-5 7 5v10h-5v-5a2 2 0 0 0-4 0v5z" />,
  3: (
    <>
      <path d="M4 16c3-6 5-6 8 0s5 6 8 0" stroke="currentColor" strokeWidth="3.6" fill="none" strokeLinecap="round" />
      <circle cx="17" cy="7" r="2.6" />
    </>
  ),
  4: (
    <>
      <path d="M5 5h6v6H5zM13 13h6v6h-6z" />
      <path d="M13 5h6v6h-6zM5 13h6v6H5z" opacity=".45" />
    </>
  ),
  5: (
    <>
      <path d="M12 3.5l8 14.5H4z" />
      <path d="M12 3.5l4 14.5H4z" fill="#fff" opacity=".28" />
    </>
  ),
  6: (
    <>
      <path d="M5 12a7 7 0 0 1 14 0z" />
      <path d="M5 14h14a7 7 0 0 1-14 0z" opacity=".5" />
    </>
  ),
  7: <path d="M6 4h5a4 4 0 0 1 0 8H6zM6 13h7a3.5 3.5 0 0 1 0 7H6z" />,
};

/** The logo of a company, drawn from its name: always the same shape in the same colours. */
export function Mark({ name, className }: { name: string; className?: string }) {
  const { ink, ground, shape } = markOf(name);
  return (
    <span aria-hidden className={cn("inline-grid size-9 shrink-0 place-items-center rounded-[28%]", className)} style={{ background: ground, color: ink }}>
      <svg viewBox="0 0 24 24" fill="currentColor" className="size-[68%]">
        {SHAPE[shape]}
      </svg>
    </span>
  );
}
