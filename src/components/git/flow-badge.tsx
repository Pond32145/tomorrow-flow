import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { FlowRole } from "@/lib/git-flow";

const ROLE_CLASS: Record<FlowRole, string> = {
  production: "bg-flow-production/15 text-flow-production",
  develop: "bg-flow-develop/15 text-flow-develop",
  feature: "bg-flow-feature/15 text-flow-feature",
  release: "bg-flow-release/15 text-flow-release",
  hotfix: "bg-flow-hotfix/15 text-flow-hotfix",
};

const DOT_CLASS: Record<FlowRole, string> = {
  production: "bg-flow-production",
  develop: "bg-flow-develop",
  feature: "bg-flow-feature",
  release: "bg-flow-release",
  hotfix: "bg-flow-hotfix",
};

export function FlowBadge({
  role,
  children,
  dot = false,
  className,
}: {
  role: FlowRole;
  children: ReactNode;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-sm px-1.5 py-px text-[10.5px] font-medium",
        ROLE_CLASS[role],
        className,
      )}
    >
      {dot ? <span className={cn("size-1.5 rounded-full", DOT_CLASS[role])} /> : null}
      {children}
    </span>
  );
}
