import type { ComponentProps } from "react";
import { Group, Panel, Separator } from "react-resizable-panels";
import { cn } from "@/lib/utils";

function ResizeHandle({ className, ...props }: ComponentProps<typeof Separator>) {
  return (
    <Separator
      className={cn(
        "bg-gutter data-[orientation=horizontal]:h-full data-[orientation=horizontal]:w-1.5 data-[orientation=vertical]:h-1.5 data-[orientation=vertical]:w-full hover:bg-accent/50 data-[separator=active]:bg-accent/60",
        className,
      )}
      {...props}
    />
  );
}

export { Group as ResizableGroup, Panel as ResizablePanel, ResizeHandle };
