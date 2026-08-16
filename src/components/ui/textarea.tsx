import * as React from "react";
import { cn } from "@/lib/utils";

const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<"textarea">>(
  ({ className, ...props }, ref) => (
    <textarea
      className={cn(
        "flex min-h-20 w-full resize-none rounded-md border border-border bg-background px-2.5 py-2 text-[13px] text-foreground placeholder:text-muted/80 outline-none transition-opacity duration-150 focus-visible:border-accent/50 disabled:opacity-40",
        className,
      )}
      ref={ref}
      {...props}
    />
  ),
);
Textarea.displayName = "Textarea";

export { Textarea };
