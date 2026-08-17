import { cn } from "@/lib/utils";
import { avatarUrl } from "@/lib/avatar";
import { colorFromName } from "@/lib/color";
import { useState } from "react";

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

export function AuthorAvatar({
  name,
  email,
  className,
}: {
  name: string;
  email?: string | null;
  className?: string;
}) {
  const src = avatarUrl(email);
  const [failed, setFailed] = useState(false);
  const initial = name.trim().slice(0, 1).toUpperCase() || "?";

  if (src && !failed) {
    return (
      <img
        src={src}
        alt=""
        className={cn("size-4 shrink-0 rounded-full object-cover", className)}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <span
      className={cn(
        "inline-flex size-4 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold text-black",
        className,
      )}
      style={{ background: colorFromName(name) }}
      aria-hidden
    >
      {initial}
    </span>
  );
}
