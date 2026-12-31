import Link from "next/link";
import { Peak } from "@/components/logo";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-svh place-items-center bg-sheet px-5">
      <div className="grid max-w-md justify-items-start gap-3">
        <Peak className="size-11" />
        <h1 className="mt-2 text-3xl tracking-[-0.03em]">There is no page here</h1>
        <p className="text-soft">The address is wrong, or the page was moved.</p>
        <Link href="/" className={buttonVariants({ className: "mt-2" })}>
          Go to the first page
        </Link>
      </div>
    </main>
  );
}
