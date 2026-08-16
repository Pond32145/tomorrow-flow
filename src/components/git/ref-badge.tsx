import { cn } from "@/lib/utils";
import { colorFromName } from "@/lib/color";

export function RefBadge({ name }: { name: string }) {
  const color = colorFromName(name);
  return (
    <span
      className="max-w-[160px] truncate rounded-sm px-1 py-px text-[10.5px] font-medium leading-4 text-black"
      style={{ background: color }}
    >
      {name}
    </span>
  );
}

export function AuthorAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex size-4 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold text-black",
        className,
      )}
      style={{ background: colorFromName(name) }}
      aria-hidden
    >
      {name.trim().slice(0, 1).toUpperCase() || "?"}
    </span>
  );
}
