import { flowKindForBranch, flowKindLabel, gitFlowOf, openGitFlowDialog } from "@/lib/git-flow";
import { modifierLabel } from "@/lib/platform";
import { SHORTCUTS } from "@/lib/shortcuts";
import { useAppStore } from "@/stores/app-store";
import { useDialogStore } from "@/stores/dialog-store";
import type { AppDialog } from "@/stores/dialog-store";

export interface AppCommand {
  id: string;
  label: string;
  group: string;
  shortcut?: string;
  requiresRepo?: boolean;
  hidden?: boolean;
  run: () => void;
}

function shortcutFor(id: string, mod: string) {
  const item = SHORTCUTS.find((entry) => entry.id === id);
  return item?.keys.replace("Mod", mod);
}

export function createAppCommands(options: {
  mod: string;
  hasRepo: boolean;
  fetchRemote: () => void;
  pullRemote: (rebase?: boolean) => void;
  pushRemote: (force?: boolean) => void;
  chooseRepository: () => void;
  initRepository: () => void;
  continueOperation: () => void;
  undoCommit: () => void;
  openTerminal: () => void;
}): AppCommand[] {
  const openDialog = (dialog: AppDialog, payload?: Record<string, string>) =>
    useDialogStore.getState().openDialog(dialog, payload);
  const status = useAppStore.getState().status;
  const flow = gitFlowOf(status);
  const currentKind = status?.branch ? flowKindForBranch(status.branch, flow) : null;

  const commands: AppCommand[] = [
    {
      id: "commit-view",
      label: "Go to Changes",
      group: "Navigate",
      requiresRepo: true,
      run: () => useAppStore.getState().setView("changes"),
    },
    {
      id: "graph-view",
      label: "Go to Graph",
      group: "Navigate",
      requiresRepo: true,
      run: () => useAppStore.getState().setView("history"),
    },
    {
      id: "search",
      label: "Search",
      group: "Navigate",
      shortcut: shortcutFor("search", options.mod),
      run: () => openDialog("search"),
    },
    {
      id: "commit",
      label: "Commit",
      group: "Git",
      shortcut: shortcutFor("commit", options.mod),
      requiresRepo: true,
      run: () => useAppStore.getState().setView("changes"),
    },
    {
      id: "push",
      label: "Push",
      group: "Git",
      shortcut: shortcutFor("push", options.mod),
      requiresRepo: true,
      run: () => void options.pushRemote(),
    },
    {
      id: "force-push",
      label: "Force Push",
      group: "Git",
      requiresRepo: true,
      run: () => void options.pushRemote(true),
    },
    {
      id: "pull",
      label: "Pull",
      group: "Git",
      shortcut: shortcutFor("pull", options.mod),
      requiresRepo: true,
      run: () => void options.pullRemote(),
    },
    {
      id: "pull-rebase",
      label: "Pull with Rebase",
      group: "Git",
      requiresRepo: true,
      run: () => void options.pullRemote(true),
    },
    {
      id: "fetch",
      label: "Fetch",
      group: "Git",
      shortcut: shortcutFor("fetch", options.mod),
      requiresRepo: true,
      run: () => void options.fetchRemote(),
    },
    {
      id: "create-branch",
      label: "Create Branch",
      group: "Git",
      requiresRepo: true,
      run: () => openDialog("createBranch"),
    },
    {
      id: "merge",
      label: "Merge",
      group: "Git",
      requiresRepo: true,
      run: () => openDialog("merge"),
    },
    {
      id: "compare",
      label: "Compare Branches",
      group: "Git",
      requiresRepo: true,
      run: () => openDialog("compare"),
    },
    {
      id: "continue",
      label: "Continue Merge or Rebase",
      group: "Git",
      requiresRepo: true,
      run: () => void options.continueOperation(),
    },
    {
      id: "undo-commit",
      label: "Undo Last Commit",
      group: "Git",
      requiresRepo: true,
      run: () => void options.undoCommit(),
    },
    {
      id: "git-flow-init",
      label: flow.initialized ? "Git Flow Settings" : "Initialize Git Flow",
      group: "Git Flow",
      requiresRepo: true,
      run: () => openGitFlowDialog("init"),
    },
    {
      id: "git-flow-feature",
      label: "Start Feature",
      group: "Git Flow",
      requiresRepo: true,
      run: () => openGitFlowDialog("start", "feature"),
    },
    {
      id: "git-flow-release",
      label: "Start Release",
      group: "Git Flow",
      requiresRepo: true,
      run: () => openGitFlowDialog("start", "release"),
    },
    {
      id: "git-flow-hotfix",
      label: "Start Hotfix",
      group: "Git Flow",
      requiresRepo: true,
      run: () => openGitFlowDialog("start", "hotfix"),
    },
    {
      id: "git-flow-finish",
      label: currentKind ? `Finish ${flowKindLabel(currentKind)}` : "Finish Git Flow Branch",
      group: "Git Flow",
      requiresRepo: true,
      hidden: !currentKind,
      run: () => openGitFlowDialog("finish"),
    },
    {
      id: "checkout",
      label: "Checkout Branch",
      group: "Git",
      requiresRepo: true,
      run: () => openDialog("search"),
    },
    {
      id: "stash",
      label: "Stash",
      group: "Git",
      requiresRepo: true,
      run: () => openDialog("stash"),
    },
    {
      id: "tag",
      label: "Create Tag",
      group: "Git",
      requiresRepo: true,
      run: () => openDialog("createTag"),
    },
    {
      id: "remotes",
      label: "Remotes",
      group: "Git",
      requiresRepo: true,
      run: () => openDialog("remotes"),
    },
    {
      id: "open",
      label: "Open Repository",
      group: "Repository",
      run: () => void options.chooseRepository(),
    },
    {
      id: "init",
      label: "Create Repository",
      group: "Repository",
      run: () => void options.initRepository(),
    },
    {
      id: "clone",
      label: "Clone Repository",
      group: "Repository",
      run: () => openDialog("clone"),
    },
    {
      id: "terminal",
      label: "Open in Terminal",
      group: "Repository",
      requiresRepo: true,
      run: () => void options.openTerminal(),
    },
    {
      id: "settings",
      label: "Settings",
      group: "Repository",
      shortcut: shortcutFor("settings", options.mod),
      run: () => openDialog("settings"),
    },
  ];

  return commands.filter((item) => !item.hidden && (options.hasRepo || !item.requiresRepo));
}

export function shortcutLabel(id: string, os: string) {
  return shortcutFor(id, modifierLabel(os));
}
