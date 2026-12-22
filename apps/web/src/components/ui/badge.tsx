import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "group/badge paper-box paper-box--sm inline-flex w-fit shrink-0 items-center justify-center gap-1.5 px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-[0.04em] whitespace-nowrap select-none [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "paper-box--lime",
        secondary: "paper-box--tan",
        destructive: "paper-box--danger",
        outline: "paper-box--white",
        ghost: "paper-box--cream",
        link: "underline underline-offset-4",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props,
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  });
}

export { Badge, badgeVariants };
