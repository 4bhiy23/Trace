import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center font-mono text-xs font-bold uppercase tracking-wider whitespace-nowrap outline-none select-none focus-visible:ring-2 focus-visible:ring-[var(--ink)] disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 cursor-pointer",
  {
    variants: {
      variant: {
        default: "paper-btn paper-btn--lime paper-btn--shadow paper-btn--fold",
        outline: "paper-btn paper-btn--white paper-btn--shadow paper-btn--fold",
        secondary: "paper-btn paper-btn--paper paper-btn--fold",
        ghost: "paper-btn paper-btn--ghost",
        destructive:
          "paper-btn paper-btn--danger paper-btn--shadow paper-btn--fold",
        link: "text-[var(--ink)] underline underline-offset-4 hover:bg-[#e9ffa3] hover:text-[#111111] px-1",
      },
      size: {
        default: "h-9 gap-2 px-4",
        xs: "h-7 gap-1 px-2.5 text-[11px]",
        sm: "h-8 gap-1.5 px-3 text-xs",
        lg: "h-11 gap-2 px-5 text-xs",
        icon: "size-8 p-0",
        "icon-xs": "size-6 p-0",
        "icon-sm": "size-7 p-0",
        "icon-lg": "size-9 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
