import { useEffect, useMemo, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { CommandList, type CommandListItem } from "@/components/ui/command-list";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { useCommandList, isTypingTarget } from "@/hooks/use-command-list";
import { useWorkspace } from "@/hooks/use-workspace";
import { createAppCommands } from "@/lib/commands";
import { gitApi } from "@/lib/git";
import { modifierLabel } from "@/lib/platform";
import { useAppStore } from "@/stores/app-store";
import { useDialogStore } from "@/stores/dialog-store";
import type { SearchResults } from "@/types/git";

function overlayOpen() {
  return useDialogStore.getState().isOverlayOpen();
}

export function CommandPalette() {
  const open = useDialogStore((s) => s.dialog === "palette");
  const closeDialog = useDialogStore((s) => s.closeDialog);
  const platform = useAppStore((s) => s.platform);
  const hasRepo = useAppStore((s) => Boolean(s.repository));
  const { fetchRemote, pullRemote, pushRemote, chooseRepository, initRepository, continueOperation, undoCommit, openTerminal } =
    useWorkspace();
  const [query, setQuery] = useState("");
  const mod = modifierLabel(platform?.os ?? "linux");

  const commands = useMemo(
    () =>
      createAppCommands({
        mod,
        hasRepo,
        fetchRemote,
        pullRemote,
        pushRemote,
        chooseRepository,
        initRepository,
        continueOperation,
        undoCommit,
        openTerminal,
      }),
    [chooseRepository, continueOperation, fetchRemote, hasRepo, initRepository, mod, openTerminal, pullRemote, pushRemote, undoCommit],
  );

  const filtered = commands.filter((item) => item.label.toLowerCase().includes(query.toLowerCase()));
  const items = useMemo<CommandListItem[]>(
    () =>
      filtered.map((item) => ({
        id: item.id,
        label: item.label,
        group: item.group,
        hint: item.shortcut ? <Kbd>{item.shortcut}</Kbd> : undefined,
      })),
    [filtered],
  );
  const { active, setActive, onKeyDown } = useCommandList(items.length, query);

  function run(item?: CommandListItem) {
    if (!item) return;
    const command = commands.find((entry) => entry.id === item.id);
    closeDialog();
    command?.run();
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    const result = onKeyDown(event);
    if (result === "run") run(items[active]);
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
      <DialogContent hideClose className="top-[16%] max-w-[460px] translate-y-0 p-1.5 shadow-lg">
        <DialogTitle className="sr-only">Command palette</DialogTitle>
        <Input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search commands..."
          role="combobox"
          aria-expanded={open}
          aria-controls="command-palette-list"
          aria-activedescendant={items[active] ? `command-option-${items[active].id}` : undefined}
          autoFocus
          className="h-9 border-0 bg-transparent px-2.5 text-[14px] focus-visible:border-transparent"
        />
        <CommandList
          listId="command-palette-list"
          items={items}
          active={active}
          onActiveChange={setActive}
          onRun={run}
          empty="No commands"
          className="mt-1"
        />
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

  const items = useMemo<CommandListItem[]>(() => {
    if (!results) return [];
    return [
      ...results.commits.map((commit) => ({
        id: `commit:${commit.sha}`,
        group: "Commits",
        label: (
          <span className="flex min-w-0 items-center">
            <span className="sha mr-2 font-mono text-[11px] text-muted">{commit.shortSha}</span>
            <span className="truncate">{commit.subject}</span>
          </span>
        ),
      })),
      ...results.branches.map((name) => ({ id: `branch:${name}`, group: "Branches", label: name })),
      ...results.tags.map((name) => ({ id: `tag:${name}`, group: "Tags", label: name })),
      ...results.files.map((path) => ({
        id: `file:${path}`,
        group: "Files",
        label: <span className="font-mono text-[11.5px]">{path}</span>,
      })),
      ...results.repositories.map((item) => ({
        id: `repo:${item.path}`,
        group: "Repositories",
        label: item.name,
      })),
    ];
  }, [results]);

  const { active, setActive, onKeyDown } = useCommandList(items.length, `${query}:${items.length}`);

  function run(item?: CommandListItem) {
    if (!item || !results) return;
    closeDialog();
    if (item.id.startsWith("commit:")) {
      const sha = item.id.slice("commit:".length);
      useAppStore.getState().setView("history");
      selectCommit(sha);
      return;
    }
    if (item.id.startsWith("branch:")) {
      void checkoutBranch(item.id.slice("branch:".length));
      return;
    }
    if (item.id.startsWith("tag:")) {
      void checkoutBranch(item.id.slice("tag:".length));
      return;
    }
    if (item.id.startsWith("file:")) {
      void openFile(item.id.slice("file:".length));
      return;
    }
    if (item.id.startsWith("repo:")) {
      void openRepository(item.id.slice("repo:".length));
    }
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    const result = onKeyDown(event);
    if (result === "run") run(items[active]);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setQuery("");
          setResults(null);
          setActive(0);
          closeDialog();
        }
      }}
    >
      <DialogContent hideClose className="top-[16%] max-w-[480px] translate-y-0 p-1.5 shadow-lg">
        <DialogTitle className="sr-only">Search</DialogTitle>
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Search commits, branches, tags, files…"
          role="combobox"
          aria-expanded={open}
          aria-controls="global-search-list"
          aria-activedescendant={items[active] ? `command-option-${items[active].id}` : undefined}
          autoFocus
          className="h-9 border-0 bg-transparent px-2.5 text-[14px] focus-visible:border-transparent"
        />
        <CommandList
          listId="global-search-list"
          items={items}
          active={active}
          onActiveChange={setActive}
          onRun={run}
          empty={results ? "No results" : "Type to search"}
          className="mt-1"
        />
      </DialogContent>
    </Dialog>
  );
}

export function useAppShortcuts() {
  const openDialog = useDialogStore((s) => s.openDialog);
  const closeDialog = useDialogStore((s) => s.closeDialog);
  const dialog = useDialogStore((s) => s.dialog);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const { fetchRemote, pullRemote, pushRemote, openRepository } = useWorkspace();

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      const typing = isTypingTarget(event.target);

      if (mod && key === "k") {
        event.preventDefault();
        if (dialog === "palette") closeDialog();
        else openDialog("palette");
        return;
      }
      if (mod && key === "p" && !event.shiftKey) {
        event.preventDefault();
        if (dialog === "search") closeDialog();
        else openDialog("search");
        return;
      }
      if (mod && key === ",") {
        event.preventDefault();
        openDialog("settings");
        return;
      }
      if (mod && key === "b") {
        event.preventDefault();
        toggleSidebar();
        return;
      }
      if (event.ctrlKey && key === "tab") {
        if (overlayOpen()) return;
        event.preventDefault();
        cycleRepoTab(event.shiftKey ? -1 : 1, openRepository);
        return;
      }
      if (typing || overlayOpen()) return;
      if (mod && event.shiftKey && key === "p") {
        event.preventDefault();
        void pushRemote();
      }
      if (mod && event.shiftKey && key === "f") {
        event.preventDefault();
        void fetchRemote();
      }
      if (mod && event.shiftKey && key === "l") {
        event.preventDefault();
        void pullRemote();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeDialog, dialog, fetchRemote, openDialog, openRepository, pullRemote, pushRemote, toggleSidebar]);
}

function cycleRepoTab(delta: number, openRepository: (path: string) => Promise<void> | void) {
  const store = useAppStore.getState();
  const tabs = store.openTabs ?? [];
  if (tabs.length < 2) return;
  const current = store.repository?.path;
  const index = Math.max(0, tabs.indexOf(current ?? ""));
  const next = tabs[(index + delta + tabs.length) % tabs.length];
  if (next && next !== current) void openRepository(next);
}
