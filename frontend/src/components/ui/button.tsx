import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const variants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-[0.84375rem] font-semibold whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-go text-on-go hover:bg-[color-mix(in_oklab,var(--go),var(--ink)_14%)]",
        outline: "border-ink/12 bg-sheet hover:border-ink/25 hover:bg-well aria-expanded:bg-well",
        secondary: "bg-well text-ink hover:bg-groove aria-expanded:bg-groove",
        soft: "bg-tint text-tint-ink hover:bg-[color-mix(in_oklab,var(--tint),var(--main)_14%)]",
        ink: "bg-ink text-sheet hover:bg-ink/85",
        ghost: "hover:bg-well aria-expanded:bg-well",
        destructive: "bg-warn-soft text-warn-ink hover:bg-[color-mix(in_oklab,var(--warn-soft),var(--warn)_16%)]",
        link: "h-auto! rounded-sm p-0! font-medium text-tint-ink underline underline-offset-4 decoration-main/35 hover:decoration-main",
      },
      size: {
        default: "h-9 gap-1.5 px-3.5 [&_svg:not([class*='size-'])]:size-[1.0625rem]",
        xs: "h-7 gap-1 rounded-md px-2.5 text-[0.78125rem] [&_svg:not([class*='size-'])]:size-3.5",
        sm: "h-8 gap-1.5 rounded-md px-3 text-[0.8125rem]",
        lg: "h-11 gap-2 px-5 text-[0.9375rem]",
        icon: "size-9 [&_svg:not([class*='size-'])]:size-[1.125rem]",
        "icon-xs": "size-7 rounded-md [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-8 rounded-md [&_svg:not([class*='size-'])]:size-[1.0625rem]",
        "icon-lg": "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

/** Merged, so the border of a variant wins over the clear one, also on a link. */
const buttonVariants = (props?: Parameters<typeof variants>[0]) => cn(variants(props))

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof variants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={buttonVariants({ variant, size, className })}
      {...props}
    />
  )
}

export { Button, buttonVariants }
