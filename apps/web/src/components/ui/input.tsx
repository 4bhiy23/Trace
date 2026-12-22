import * as React from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";
import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <span className="paper-input-wrap flex w-full min-w-0 items-center">
      <InputPrimitive
        type={type}
        data-slot="input"
        className={cn(
          "h-9 w-full min-w-0 border-0 bg-transparent px-3 py-1.5 font-mono text-xs font-semibold text-[var(--ink)] outline-none placeholder:text-[var(--ink-faint)] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm",
          className,
        )}
        {...props}
      />
    </span>
  );
}

export { Input };
