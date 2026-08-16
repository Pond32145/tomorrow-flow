import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      position="bottom-right"
      offset={36}
      duration={2800}
      toastOptions={{
        classNames: {
          toast:
            "border border-border bg-panel text-foreground text-[12.5px] shadow-none rounded-md",
          title: "text-[12.5px] font-medium",
          description: "text-[12px] text-muted",
          success: "border-success/30",
          error: "border-danger/40",
        },
      }}
    />
  );
}
