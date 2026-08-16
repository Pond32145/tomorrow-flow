import { Check, GitBranch } from "lucide-react";
import { useAppStore } from "@/stores/app-store";
import { useGitOutputStore } from "@/stores/git-output-store";

export function StatusBar() {
  const status = useAppStore((s) => s.status);
  const pending = useAppStore((s) => s.pendingOperation);
  const pendingPercent = useAppStore((s) => s.pendingPercent);
  const gitOutputOpen = useAppStore((s) => s.gitOutputOpen);
  const toggleGitOutput = useAppStore((s) => s.toggleGitOutput);
  const last = useGitOutputStore((s) => s.entries[s.entries.length - 1]);

  const dirtyCount =
    (status?.staged.length ?? 0) + (status?.unstaged.length ?? 0) + (status?.untracked.length ?? 0);

  return (
    <footer className="flex h-7 items-center gap-3 border-t border-border bg-sidebar px-3 text-[11.5px] text-muted">
      <span className="inline-flex items-center gap-1.5 text-foreground">
        <GitBranch className="size-3 text-accent" />
        {status?.isDetached ? "HEAD" : status?.branch ?? "—"}
        {status?.operation ? <span className="text-warning">{status.operation}</span> : null}
        {status && !status.isDetached && status.ahead === 0 && status.behind === 0 ? (
          <Check className="size-3 text-success" />
        ) : null}
        {status && status.ahead > 0 ? <span>↑{status.ahead}</span> : null}
        {status && status.behind > 0 ? <span>↓{status.behind}</span> : null}
      </span>
      <span className="ml-auto inline-flex items-center gap-3">
        <span>
          {pending
            ? `${pending} ${pendingPercent ?? 0}%`
            : status?.isClean
              ? "Clean"
              : `${dirtyCount} changed`}
        </span>
        <button
          type="button"
          onClick={toggleGitOutput}
          className="hover:text-foreground"
        >
          {gitOutputOpen ? "Hide output" : last?.success === false ? "Git output · error" : "Git output"}
        </button>
      </span>
    </footer>
  );
}
