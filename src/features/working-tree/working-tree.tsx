import { Check, FileWarning, List, ListTree, Search, WholeWord } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { EmptyState } from "@/components/layout/empty-state";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { ResizableGroup, ResizablePanel, ResizeHandle } from "@/components/ui/resizable";
import { Textarea } from "@/components/ui/textarea";
import { ChangeTreeSection } from "@/features/working-tree/change-tree-view";
import { isChromeTarget, isTypingTarget, listNavDelta } from "@/hooks/use-command-list";
import { useWorkspace } from "@/hooks/use-workspace";
import type { ChangeEntry } from "@/lib/change-tree";
import { modifierLabel } from "@/lib/platform";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";
import { useDialogStore } from "@/stores/dialog-store";

export function WorkingTree() {
  const status = useAppStore((s) => s.status);
  const statusLoading = useAppStore((s) => s.statusLoading);
  const statusError = useAppStore((s) => s.statusError);
  const pending = useAppStore((s) => s.pendingOperation);
  const platform = useAppStore((s) => s.platform);
  const { stageAll, unstageAll, commit, abortOperation, continueOperation, amendCommit, undoCommit, refreshStatus, selectFile } = useWorkspace();
  const changesViewMode = useAppStore((s) => s.changesViewMode);
  const setChangesViewMode = useAppStore((s) => s.setChangesViewMode);
  const [message, setMessage] = useState("");
  const [amend, setAmend] = useState(false);
  const [query, setQuery] = useState("");
  const [showFilter, setShowFilter] = useState(false);

  const staged = status?.staged ?? [];
  const unstaged = status?.unstaged ?? [];
  const untracked = status?.untracked ?? [];
  const conflicts = status?.conflicts ?? [];
  const hasChanges = staged.length + unstaged.length + untracked.length + conflicts.length > 0;
  const canCommit =
    !pending &&
    (amend ? message.trim().length > 0 || staged.length > 0 : staged.length > 0 && message.trim().length > 0);

  const conflictEntries = useMemo<ChangeEntry[]>(
    () => conflicts.map((file) => ({ ...file, source: "unstaged" as const, conflict: true })),
    [conflicts],
  );
  const unstagedEntries = useMemo<ChangeEntry[]>(
    () => [
      ...unstaged.map((file) => ({ ...file, source: "unstaged" as const })),
      ...untracked.map((file) => ({ ...file, source: "untracked" as const })),
    ],
    [unstaged, untracked],
  );
  const stagedEntries = useMemo<ChangeEntry[]>(
    () => staged.map((file) => ({ ...file, source: "staged" as const })),
    [staged],
  );
  const selectedFile = useAppStore((s) => s.selectedFile);
  const changeFiles = useMemo(
    () => [...conflictEntries, ...unstagedEntries, ...stagedEntries],
    [conflictEntries, stagedEntries, unstagedEntries],
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (useDialogStore.getState().isOverlayOpen() || isTypingTarget(event.target) || isChromeTarget(event.target)) return;
      const delta = listNavDelta(event.key);
      if (delta === null || changeFiles.length === 0) return;
      event.preventDefault();
      const current = Math.max(
        0,
        changeFiles.findIndex((file) => file.path === selectedFile?.path && file.source === selectedFile.source),
      );
      const next =
        delta === "home"
          ? 0
          : delta === "end"
            ? changeFiles.length - 1
            : Math.min(Math.max(current + delta, 0), changeFiles.length - 1);
      const file = changeFiles[next];
      if (!file) return;
      selectFile({ path: file.path, originalPath: file.originalPath, source: file.source });
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [changeFiles, selectFile, selectedFile]);

  if (statusLoading && !status) {
    return <div className="p-4 text-[12.5px] text-muted">Reading working tree…</div>;
  }

  if (statusError && !status) {
    return (
      <EmptyState
        icon={<FileWarning className="size-5" />}
        title="Could not read repository status"
        description={statusError}
        action={
          <Button variant="outline" size="sm" onClick={() => void refreshStatus()}>
            Retry
          </Button>
        }
      />
    );
  }

  async function onCommit() {
    if (!canCommit) {
      return;
    }
    if (amend) {
      await amendCommit(message.trim());
    } else {
      await commit(message);
    }
    setMessage("");
    setAmend(false);
  }

  return (
    <div className="flex h-full flex-col bg-sidebar">
      {statusError && status ? (
        <div className="flex items-center justify-between gap-2 border-b border-border bg-hover px-3 py-1.5 text-[12px]">
          <span className="min-w-0 truncate text-muted">{statusError}</span>
          <Button variant="ghost" size="sm" onClick={() => void refreshStatus()}>
            Retry
          </Button>
        </div>
      ) : null}
      <div className="flex h-8 items-center gap-1 border-b border-border bg-sidebar px-2">
        <div className="text-[12px] font-medium">Changes</div>
        <div className="ml-auto flex items-center gap-1">
          {showFilter ? (
            <Input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setQuery("");
                  setShowFilter(false);
                }
              }}
              placeholder="Filter files"
              className="h-6 w-40 px-2 text-[12px]"
            />
          ) : null}
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            aria-label="Filter files"
            onClick={() => {
              setShowFilter((value) => {
                if (value) {
                  setQuery("");
                }
                return !value;
              });
            }}
          >
            <Search className="size-3.5" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-6 w-6" aria-label="View as" title="View as">
                {changesViewMode === "tree" ? (
                  <ListTree className="size-3.5" />
                ) : changesViewMode === "list" ? (
                  <List className="size-3.5" />
                ) : (
                  <WholeWord className="size-3.5" />
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-52">
              <ViewModeItem
                active={changesViewMode === "tree"}
                icon={<ListTree className="size-3.5 text-muted" />}
                label="Tree"
                hint="Nested folders"
                onSelect={() => setChangesViewMode("tree")}
              />
              <ViewModeItem
                active={changesViewMode === "list"}
                icon={<List className="size-3.5 text-muted" />}
                label="List"
                hint="Name and folder"
                onSelect={() => setChangesViewMode("list")}
              />
              <ViewModeItem
                active={changesViewMode === "path"}
                icon={<WholeWord className="size-3.5 text-muted" />}
                label="Full path"
                hint="One line per file"
                onSelect={() => setChangesViewMode("path")}
              />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      {status?.operation ? (
        <div className="flex items-center justify-between gap-2 border-b border-border bg-hover px-3 py-1.5 text-[12px]">
          <span>
            {status.operation === "rebase"
              ? "Rebase in progress"
              : status.operation === "cherry-pick"
                ? "Cherry-pick in progress"
                : status.operation === "revert"
                  ? "Revert in progress"
                  : "Merge in progress"}
            {conflicts.length > 0 ? ` · ${conflicts.length} conflict${conflicts.length === 1 ? "" : "s"}` : ""}
          </span>
          <div className="flex items-center gap-1">
            <Button variant="accent" size="sm" disabled={conflicts.length > 0} onClick={() => void continueOperation()}>
              Continue
            </Button>
            <Button variant="ghost" size="sm" onClick={() => void abortOperation()}>
              Abort
            </Button>
          </div>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col">
        {!hasChanges ? (
          <EmptyState
            icon={<Check className="size-5" />}
            title="Working tree is clean"
            description="No staged, unstaged, or untracked changes."
          />
        ) : (
          <>
            {conflictEntries.length > 0 ? (
              <div className="max-h-[30%] shrink-0 overflow-auto">
                <ChangeTreeSection title="Conflicts" files={conflictEntries} source="unstaged" query={query} />
              </div>
            ) : null}
            <ResizableGroup orientation="vertical" className="h-full min-h-0 flex-1" id="changes-split">
              <ResizablePanel id="unstaged" defaultSize="50" minSize="22" className="overflow-hidden">
                <ChangeTreeSection
                  title="Unstaged"
                  files={unstagedEntries}
                  source="unstaged"
                  query={query}
                  fill
                  emptyLabel="No unstaged files"
                  action={
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={unstagedEntries.length === 0}
                      onClick={() => void stageAll()}
                    >
                      Stage
                    </Button>
                  }
                />
              </ResizablePanel>
              <ResizeHandle />
              <ResizablePanel id="staged" defaultSize="50" minSize="22" className="overflow-hidden">
                <ChangeTreeSection
                  title="Staged"
                  files={stagedEntries}
                  source="staged"
                  query={query}
                  fill
                  emptyLabel="No staged files"
                  action={
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={stagedEntries.length === 0}
                      onClick={() => void unstageAll()}
                    >
                      Unstage
                    </Button>
                  }
                />
              </ResizablePanel>
            </ResizableGroup>
          </>
        )}
      </div>

      <div className="border-t border-border bg-panel p-3">
        <Textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Commit message"
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
              event.preventDefault();
              void onCommit();
            }
          }}
        />
        <div className="mt-2 flex items-center justify-between gap-2">
          <label className="flex items-center gap-1.5 text-[11.5px] text-muted">
            <Checkbox checked={amend} onCheckedChange={(value) => setAmend(value === true)} />
            Amend
          </label>
          <button type="button" className="text-[11.5px] text-muted hover:text-foreground" onClick={() => void undoCommit()}>
            Undo last commit
          </button>
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span className="text-[11px] text-muted">
            <Kbd>{modifierLabel(platform?.os ?? "linux")}</Kbd> + <Kbd>Enter</Kbd> to {amend ? "amend" : "commit"}
          </span>
          <Button variant="accent" disabled={!canCommit} onClick={() => void onCommit()}>
            {amend ? "Amend" : "Commit"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function ViewModeItem({
  active,
  icon,
  label,
  hint,
  onSelect,
}: {
  active: boolean;
  icon: ReactNode;
  label: string;
  hint: string;
  onSelect: () => void;
}) {
  return (
    <DropdownMenuItem className="gap-2" onSelect={onSelect}>
      {icon}
      <span className="flex min-w-0 flex-1 flex-col">
        <span>{label}</span>
        <span className="text-[11px] text-muted">{hint}</span>
      </span>
      <Check className={cn("size-3.5", active ? "opacity-100" : "opacity-0")} />
    </DropdownMenuItem>
  );
}
