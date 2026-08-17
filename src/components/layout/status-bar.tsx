import { Check, GitBranch } from "lucide-react";
import { FlowBadge } from "@/components/git/flow-badge";
import { flowKindForBranch, flowKindLabel, gitFlowOf, openGitFlowDialog } from "@/lib/git-flow";
import { useAppStore } from "@/stores/app-store";
import { useGitOutputStore } from "@/stores/git-output-store";

export function StatusBar() {
  const status = useAppStore((s) => s.status);
  const pending = useAppStore((s) => s.pendingOperation);
  const pendingPercent = useAppStore((s) => s.pendingPercent);
  const gitOutputOpen = useAppStore((s) => s.gitOutputOpen);
  const toggleGitOutput = useAppStore((s) => s.toggleGitOutput);
  const last = useGitOutputStore((s) => s.entries[s.entries.length - 1]);
  const flow = gitFlowOf(status);
  const currentKind = status?.branch ? flowKindForBranch(status.branch, flow) : null;
  const flowRole =
    currentKind ??
    (status?.branch === flow.production
      ? "production"
      : status?.branch === flow.develop
        ? "develop"
        : null);

  const dirtyCount =
    (status?.staged.length ?? 0) + (status?.unstaged.length ?? 0) + (status?.untracked.length ?? 0);

  function onFlowClick() {
    if (!status) return;
    if (!flow.initialized) {
      openGitFlowDialog("init");
      return;
    }
    if (currentKind && status.branch) {
      openGitFlowDialog("finish", currentKind, status.branch);
      return;
    }
    openGitFlowDialog("start", "feature");
  }

  return (
    <footer className="flex h-7 items-center gap-3 border-t border-border bg-sidebar px-3 text-[11.5px] text-muted">
      <span className="inline-flex items-center gap-1.5 text-foreground">
        <GitBranch className="size-3 text-accent" />
        {status?.isDetached ? "HEAD" : status?.branch ?? "—"}
        {status?.operation ? <span className="text-warning">{status.operation}</span> : null}
        {status && !status.isDetached && status.ahead === 0 && status.behind === 0 ? (
          <Check className="size-3 text-success" />
        ) : null}
        {status && status.ahead > 0 ? <span className="text-accent">↑{status.ahead}</span> : null}
        {status && status.behind > 0 ? <span className="text-warning">↓{status.behind}</span> : null}
      </span>
      {status ? (
        <button
          type="button"
          onClick={onFlowClick}
          className="inline-flex items-center gap-1.5 truncate rounded-md px-1.5 py-0.5 hover:bg-hover"
          title={
            flow.initialized
              ? `${flow.production} / ${flow.develop}`
              : "Initialize Git Flow"
          }
        >
          {flow.initialized ? (
            <>
              {flowRole ? (
                <FlowBadge role={flowRole} dot>
                  {currentKind ? flowKindLabel(currentKind) : flowRole === "production" ? "Production" : "Develop"}
                </FlowBadge>
              ) : (
                <FlowBadge role="feature" dot>
                  Git Flow
                </FlowBadge>
              )}
              <span className="text-muted">
                {flow.production} → {flow.develop}
              </span>
            </>
          ) : (
            <span className="text-accent">Set up Git Flow</span>
          )}
        </button>
      ) : null}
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
          className={last?.success === false && !gitOutputOpen ? "text-danger hover:text-foreground" : "hover:text-foreground"}
        >
          {gitOutputOpen ? "Hide output" : last?.success === false ? "Git output · error" : "Git output"}
        </button>
      </span>
    </footer>
  );
}
