import { useVirtualizer } from "@tanstack/react-virtual";
import { GitCommitHorizontal } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";
import { AuthorAvatar, RefBadge } from "@/components/git/ref-badge";
import { EmptyState } from "@/components/layout/empty-state";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { GraphLane, GRAPH_LANE_GAP, GRAPH_ROW_HEIGHT } from "@/features/graph/graph-lane";
import { isChromeTarget, isTypingTarget, listNavDelta } from "@/hooks/use-command-list";
import { useWorkspace } from "@/hooks/use-workspace";
import { formatRelativeTime } from "@/lib/format";
import { layoutGraph } from "@/lib/graph";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";
import { useDialogStore } from "@/stores/dialog-store";

function CommitRow({
  commit,
  selected,
  maxLanes,
  columns,
  onSelect,
}: {
  commit: ReturnType<typeof layoutGraph>[number];
  selected: boolean;
  maxLanes: number;
  columns: string;
  onSelect: () => void;
}) {
  const { copyText, cherryPick, revertCommit, checkoutBranch } = useWorkspace();
  const openDialog = useDialogStore((s) => s.openDialog);
  const labels = commit.refs.filter((ref) => ref !== "HEAD");

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <button
          type="button"
          onClick={onSelect}
          className={cn(
            "grid h-8 w-full items-center overflow-visible text-left text-[12.5px] hover:bg-hover",
            selected && "bg-selected",
          )}
          style={{ gridTemplateColumns: columns }}
        >
          <GraphLane commit={commit} maxLanes={maxLanes} />
          <div className="flex min-w-0 items-center gap-1.5 pr-3">
            {labels.slice(0, 4).map((ref) => (
              <RefBadge key={ref} name={ref} />
            ))}
            <span className="truncate">{commit.subject || "(no message)"}</span>
          </div>
          <span className="flex min-w-0 items-center gap-1.5 truncate pr-3 text-foreground/80">
            <AuthorAvatar name={commit.authorName} email={commit.authorEmail} />
            <span className="truncate">{commit.authorName}</span>
          </span>
          <span className="sha pr-3 font-mono text-[11.5px] text-foreground/80">{commit.shortSha}</span>
          <span className="truncate pr-3 text-[12px] text-foreground/80">{formatRelativeTime(commit.timestamp)}</span>
        </button>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onSelect={() => void copyText(commit.sha, "SHA copied")}>Copy SHA</ContextMenuItem>
        <ContextMenuItem onSelect={() => void copyText(commit.subject, "Commit message copied")}>
          Copy Commit Message
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem onSelect={() => openDialog("createBranch", { startPoint: commit.sha })}>
          Create Branch
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => openDialog("createTag", { sha: commit.sha })}>
          Create Tag
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => void checkoutBranch(commit.sha)}>Checkout</ContextMenuItem>
        <ContextMenuItem onSelect={() => void cherryPick(commit.sha)}>Cherry-pick</ContextMenuItem>
        <ContextMenuItem onSelect={() => void revertCommit(commit.sha)}>Revert</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

export function CommitList() {
  const graph = useAppStore((s) => s.graph);
  const commits = useAppStore((s) => s.commits);
  const loading = useAppStore((s) => s.graphLoading || s.commitsLoading);
  const error = useAppStore((s) => s.commitsError);
  const selected = useAppStore((s) => s.selectedCommitSha);
  const { selectCommit, loadCommits } = useWorkspace();
  const parentRef = useRef<HTMLDivElement>(null);

  const rows = useMemo(
    () =>
      layoutGraph(
        graph.length > 0
          ? graph
          : commits.map((commit) => ({ ...commit, parents: [] })),
      ),
    [graph, commits],
  );
  const maxLanes = Math.max(1, ...rows.map((row) => row.laneCount));
  const graphWidth = Math.max(maxLanes, 1) * GRAPH_LANE_GAP + 8;
  const columns = `${graphWidth}px minmax(0,1fr) 168px 76px 108px`;

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => GRAPH_ROW_HEIGHT,
    overscan: 18,
  });

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (useDialogStore.getState().isOverlayOpen() || isTypingTarget(event.target) || isChromeTarget(event.target)) return;
      const delta = listNavDelta(event.key);
      if (delta === null || rows.length === 0) return;
      event.preventDefault();
      const current = Math.max(0, rows.findIndex((row) => row.sha === selected));
      const next =
        delta === "home" ? 0 : delta === "end" ? rows.length - 1 : Math.min(Math.max(current + delta, 0), rows.length - 1);
      const commit = rows[next];
      if (!commit) return;
      selectCommit(commit.sha);
      virtualizer.scrollToIndex(next, { align: "auto" });
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [rows, selectCommit, selected, virtualizer]);

  if (loading && rows.length === 0) {
    return <div className="p-4 text-[12.5px] text-muted">Loading graph…</div>;
  }

  if (error && rows.length === 0) {
    return (
      <EmptyState
        title="Could not load history"
        description={error}
        action={
          <button
            type="button"
            className="rounded-md border border-border px-2.5 py-1 text-[12.5px] hover:bg-hover"
            onClick={() => void loadCommits()}
          >
            Retry
          </button>
        }
      />
    );
  }

  if (!loading && rows.length === 0) {
    return (
      <EmptyState
        icon={<GitCommitHorizontal className="size-5" />}
        title="No commits yet"
        description="This repository does not have any commits."
      />
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div
        className="grid h-7 items-center border-b border-border text-[11px] font-medium uppercase tracking-[0.06em] text-muted"
        style={{ gridTemplateColumns: columns }}
      >
        <span />
        <span>Description</span>
        <span>Author</span>
        <span>Commit</span>
        <span className="pr-3">Date</span>
      </div>
      <div ref={parentRef} className="flex-1 overflow-auto">
        <div className="relative w-full" style={{ height: `${virtualizer.getTotalSize()}px` }}>
          {virtualizer.getVirtualItems().map((item) => {
            const commit = rows[item.index];
            return (
              <div
                key={commit.sha}
                className="absolute left-0 top-0 w-full overflow-visible"
                style={{ height: GRAPH_ROW_HEIGHT, transform: `translateY(${item.start}px)` }}
              >
                <CommitRow
                  commit={commit}
                  selected={selected === commit.sha}
                  maxLanes={maxLanes}
                  columns={columns}
                  onSelect={() => selectCommit(commit.sha)}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
