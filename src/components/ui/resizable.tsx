import type { ComponentProps } from "react";
import { Group, Panel, Separator } from "react-resizable-panels";
import { cn } from "@/lib/utils";

function ResizeHandle({ className, ...props }: ComponentProps<typeof Separator>) {
  return (
    <Separator
      className={cn(
        "bg-border data-[orientation=horizontal]:h-full data-[orientation=horizontal]:w-px data-[orientation=vertical]:h-px data-[orientation=vertical]:w-full hover:bg-accent/40 data-[separator=active]:bg-accent/50",
        className,
      )}
      {...props}
    />
  );
}

export { Group as ResizableGroup, Panel as ResizablePanel, ResizeHandle };
