import type { ReactNode } from "react";
import { FolderGit2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div className={cn("flex h-full flex-col items-center justify-center gap-2 px-6 text-center", className)}>
      <div className="text-muted">
        {icon ?? <FolderGit2 className="size-5" />}
      </div>
      <div className="text-[13px] font-medium text-foreground">{title}</div>
      {description ? <p className="max-w-sm text-[12.5px] text-muted">{description}</p> : null}
      {action ? <div className="mt-2 flex items-center gap-2">{action}</div> : null}
    </div>
  );
}
