import { cn } from "@/lib/utils";

export function StatusBadge({ status }: { status: string }) {
  const letter = (status === "." ? "M" : status).slice(0, 1);
  return (
    <span
      className={cn(
        "inline-flex w-3.5 justify-center font-mono text-[11px] font-medium",
        letter === "M" && "text-warning",
        letter === "A" && "text-success",
        letter === "D" && "text-danger",
        letter === "R" && "text-accent",
        letter === "C" && "text-accent",
        letter === "?" && "text-muted",
        letter === "U" && "text-danger",
      )}
    >
      {letter}
    </span>
  );
}
