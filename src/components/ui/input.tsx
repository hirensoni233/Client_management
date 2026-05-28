import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={cn(
          "h-10 w-full rounded-lg border border-default bg-[var(--surface)] px-3 text-sm placeholder:text-muted",
          className,
        )}
        {...props}
      />
    );
  },
);

Input.displayName = "Input";
