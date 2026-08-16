import { useEffect, useMemo, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { useWorkspace } from "@/hooks/use-workspace";
import { gitApi } from "@/lib/git";
import { modifierLabel } from "@/lib/platform";
import { SHORTCUTS } from "@/lib/shortcuts";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";
import { useDialogStore } from "@/stores/dialog-store";
import type { SearchResults } from "@/types/git";

interface PaletteCommand {
  id: string;
  label: string;
  shortcut?: string;
  run: () => void;
}

function shortcutLabel(id: string, mod: string) {
  const item = SHORTCUTS.find((entry) => entry.id === id);
  return item?.keys.replace("Mod", mod);
}

export function CommandPalette() {
  const open = useDialogStore((s) => s.dialog === "palette");
  const closeDialog = useDialogStore((s) => s.closeDialog);
  const openDialog = useDialogStore((s) => s.openDialog);
  const platform = useAppStore((s) => s.platform);
  const hasRepo = useAppStore((s) => Boolean(s.repository));
  const { fetchRemote, pullRemote, pushRemote, chooseRepository, initRepository, continueOperation, undoCommit, openTerminal } =
    useWorkspace();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const mod = modifierLabel(platform?.os ?? "linux");

  const commands = useMemo<PaletteCommand[]>(
    () => [
      { id: "commit-view", label: "Go to Changes", run: () => useAppStore.getState().setView("changes") },
      { id: "graph-view", label: "Go to Graph", run: () => useAppStore.getState().setView("history") },
      { id: "commit", label: "Commit", shortcut: shortcutLabel("commit", mod), run: () => useAppStore.getState().setView("changes") },
      { id: "push", label: "Push", shortcut: shortcutLabel("push", mod), run: () => void pushRemote() },
      { id: "force-push", label: "Force Push", run: () => void pushRemote(true) },
      { id: "pull", label: "Pull", shortcut: shortcutLabel("pull", mod), run: () => void pullRemote() },
      { id: "pull-rebase", label: "Pull with Rebase", run: () => void pullRemote(true) },
      { id: "fetch", label: "Fetch", shortcut: shortcutLabel("fetch", mod), run: () => void fetchRemote() },
      { id: "create-branch", label: "Create Branch", run: () => openDialog("createBranch") },
      { id: "merge", label: "Merge", run: () => openDialog("merge") },
      { id: "compare", label: "Compare Branches", run: () => openDialog("compare") },
      { id: "continue", label: "Continue Merge or Rebase", run: () => void continueOperation() },
      { id: "undo-commit", label: "Undo Last Commit", run: () => void undoCommit() },
      { id: "git-flow-init", label: "Initialize Git Flow", run: () => openDialog("gitFlowInit") },
      { id: "git-flow-feature", label: "Start Feature", run: () => openDialog("gitFlowStart", { kind: "feature" }) },
      { id: "git-flow-release", label: "Start Release", run: () => openDialog("gitFlowStart", { kind: "release" }) },
      { id: "git-flow-hotfix", label: "Start Hotfix", run: () => openDialog("gitFlowStart", { kind: "hotfix" }) },
      { id: "git-flow-finish", label: "Finish Git Flow Branch", run: () => openDialog("gitFlowFinish") },
      { id: "checkout", label: "Checkout Branch", run: () => openDialog("search") },
      { id: "stash", label: "Stash", run: () => openDialog("stash") },
      { id: "tag", label: "Create Tag", run: () => openDialog("createTag") },
      { id: "remotes", label: "Remotes", run: () => openDialog("remotes") },
      { id: "open", label: "Open Repository", run: () => void chooseRepository() },
      { id: "init", label: "Create Repository", run: () => void initRepository() },
      { id: "clone", label: "Clone Repository", run: () => openDialog("clone") },
      { id: "terminal", label: "Open in Terminal", run: () => void openTerminal() },
      { id: "settings", label: "Settings", shortcut: shortcutLabel("settings", mod), run: () => openDialog("settings") },
    ].filter((item) => hasRepo || ["open", "clone", "settings", "init"].includes(item.id)),
    [chooseRepository, continueOperation, fetchRemote, hasRepo, initRepository, mod, openDialog, openTerminal, pullRemote, pushRemote, undoCommit],
  );

  const filtered = commands.filter((item) => item.label.toLowerCase().includes(query.toLowerCase()));
  const selected = Math.min(active, Math.max(filtered.length - 1, 0));

  function run(item?: PaletteCommand) {
    if (!item) return;
    closeDialog();
    item.run();
  }

  function onKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((value) => Math.min(value + 1, filtered.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((value) => Math.max(value - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      run(filtered[selected]);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setQuery("");
          setActive(0);
          closeDialog();
        }
      }}
    >
      <DialogContent className="top-[18%] max-w-[440px] translate-y-0 p-2">
        <Input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder="Search commands..."
          autoFocus
        />
        <div className="mt-1 max-h-72 overflow-auto">
          {filtered.length === 0 ? (
            <div className="px-2 py-3 text-[12.5px] text-muted">No commands</div>
          ) : (
            filtered.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className={cn(
                  "flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-left text-[12.5px] hover:bg-hover",
                  index === selected && "bg-selected",
                )}
                onMouseEnter={() => setActive(index)}
                onClick={() => run(item)}
              >
                <span>{item.label}</span>
                {item.shortcut ? <Kbd>{item.shortcut}</Kbd> : null}
              </button>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function GlobalSearch() {
  const open = useDialogStore((s) => s.dialog === "search");
  const closeDialog = useDialogStore((s) => s.closeDialog);
  const repo = useAppStore((s) => s.repository);
  const recents = useAppStore((s) => s.recents);
  const { openRepository, checkoutBranch, selectCommit, openFile } = useWorkspace();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);

  useEffect(() => {
    if (!open) return;
    if (!repo) {
      const lowered = query.toLowerCase();
      setResults({
        commits: [],
        branches: [],
        tags: [],
        files: [],
        repositories: recents.filter(
          (item) =>
            !query ||
            item.name.toLowerCase().includes(lowered) ||
            item.path.toLowerCase().includes(lowered),
        ),
      });
      return;
    }
    const handle = window.setTimeout(() => {
      void gitApi.search(repo.path, query).then(setResults);
    }, 140);
    return () => window.clearTimeout(handle);
  }, [open, query, recents, repo]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setQuery("");
          setResults(null);
          closeDialog();
        }
      }}
    >
      <DialogContent className="top-[18%] max-w-[480px] translate-y-0 p-2">
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search commits, branches, tags, files…"
          autoFocus
        />
        <div className="mt-1 max-h-80 overflow-auto text-[12.5px]">
          {!results ? (
            <div className="px-2 py-3 text-muted">Type to search</div>
          ) : (
            <>
              <ResultGroup title="Commits">
                {results.commits.map((commit) => (
                  <button
                    key={commit.sha}
                    type="button"
                    className={rowClass}
                    onClick={() => {
                      closeDialog();
                      useAppStore.getState().setView("history");
                      selectCommit(commit.sha);
                    }}
                  >
                    <span className="sha mr-2 font-mono text-[11px] text-muted">{commit.shortSha}</span>
                    {commit.subject}
                  </button>
                ))}
              </ResultGroup>
              <ResultGroup title="Branches">
                {results.branches.map((name) => (
                  <button
                    key={name}
                    type="button"
                    className={rowClass}
                    onClick={() => {
                      closeDialog();
                      void checkoutBranch(name);
                    }}
                  >
                    {name}
                  </button>
                ))}
              </ResultGroup>
              <ResultGroup title="Tags">
                {results.tags.map((name) => (
                  <button
                    key={name}
                    type="button"
                    className={rowClass}
                    onClick={() => {
                      closeDialog();
                      void checkoutBranch(name);
                    }}
                  >
                    {name}
                  </button>
                ))}
              </ResultGroup>
              <ResultGroup title="Files">
                {results.files.map((path) => (
                  <button
                    key={path}
                    type="button"
                    className={cn(rowClass, "font-mono text-[11.5px]")}
                    onClick={() => {
                      closeDialog();
                      void openFile(path);
                    }}
                  >
                    {path}
                  </button>
                ))}
              </ResultGroup>
              <ResultGroup title="Repositories">
                {results.repositories.map((item) => (
                  <button
                    key={item.path}
                    type="button"
                    className={rowClass}
                    onClick={() => {
                      closeDialog();
                      void openRepository(item.path);
                    }}
                  >
                    {item.name}
                  </button>
                ))}
              </ResultGroup>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

const rowClass = "block w-full truncate px-2 py-1.5 text-left hover:bg-hover";

function ResultGroup({ title, children }: { title: string; children: ReactNode }) {
  const items = Array.isArray(children) ? children.filter(Boolean) : children ? [children] : [];
  if (items.length === 0) return null;
  return (
    <div className="py-1">
      <div className="px-2 py-1 text-[11px] uppercase tracking-[0.08em] text-muted">{title}</div>
      {children}
    </div>
  );
}

export function useAppShortcuts() {
  const openDialog = useDialogStore((s) => s.openDialog);
  const dialog = useDialogStore((s) => s.dialog);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const { fetchRemote, pullRemote, pushRemote } = useWorkspace();

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const mod = event.metaKey || event.ctrlKey;
      if (!mod) return;
      const key = event.key.toLowerCase();
      const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;

      if (key === "k") {
        event.preventDefault();
        openDialog("palette");
        return;
      }
      if (key === "p" && !event.shiftKey) {
        event.preventDefault();
        openDialog("search");
        return;
      }
      if (key === ",") {
        event.preventDefault();
        openDialog("settings");
        return;
      }
      if (key === "b") {
        event.preventDefault();
        toggleSidebar();
        return;
      }
      if (typing || dialog) return;
      if (event.shiftKey && key === "p") {
        event.preventDefault();
        void pushRemote();
      }
      if (event.shiftKey && key === "f") {
        event.preventDefault();
        void fetchRemote();
      }
      if (event.shiftKey && key === "l") {
        event.preventDefault();
        void pullRemote();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dialog, fetchRemote, openDialog, pullRemote, pushRemote, toggleSidebar]);
}
