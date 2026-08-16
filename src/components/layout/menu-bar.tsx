import { getCurrentWindow } from "@tauri-apps/api/window";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { WindowControls } from "@/components/layout/window-controls";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useWorkspace } from "@/hooks/use-workspace";
import { flowKindForBranch, flowKindLabel, gitFlowOf } from "@/lib/git-flow";
import { modifierLabel } from "@/lib/platform";
import { gitApi } from "@/lib/git";
import { applyTheme, useSettingsStore } from "@/stores/settings-store";
import { useAppStore } from "@/stores/app-store";
import { useDialogStore } from "@/stores/dialog-store";

function Menu({ label, children }: { label: string; children: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="rounded-sm px-2 py-0.5 text-[12px] text-foreground/85 outline-none hover:bg-hover">
        {label}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">{children}</DropdownMenuContent>
    </DropdownMenu>
  );
}

export function MenuBar() {
  const platform = useAppStore((s) => s.platform);
  const hasRepo = useAppStore((s) => Boolean(s.repository));
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const toggleGitOutput = useAppStore((s) => s.toggleGitOutput);
  const setView = useAppStore((s) => s.setView);
  const openDialog = useDialogStore((s) => s.openDialog);
  const settings = useSettingsStore((s) => s.settings);
  const setSettings = useSettingsStore((s) => s.setSettings);
  const { chooseRepository, fetchRemote, pullRemote, pushRemote, closeCurrentTab, initRepository, openTerminal, continueOperation } =
    useWorkspace();
  const mod = modifierLabel(platform?.os ?? "linux");
  const status = useAppStore((s) => s.status);
  const flow = gitFlowOf(status);
  const currentKind = status?.branch ? flowKindForBranch(status.branch, flow) : null;

  function openGitFlow(action: "init" | "start" | "finish", kind?: string) {
    if (action !== "init" && !flow.initialized) {
      openDialog("gitFlowInit");
      return;
    }
    if (action === "init") openDialog("gitFlowInit");
    if (action === "start") openDialog("gitFlowStart", { kind: kind ?? "feature" });
    if (action === "finish") {
      openDialog("gitFlowFinish", { kind: kind ?? currentKind ?? "feature", name: status?.branch ?? "" });
    }
  }

  async function persistTheme(theme: string) {
    const saved = await gitApi.saveSettings({ ...settings, theme });
    setSettings(saved);
    applyTheme(saved.theme);
  }

  return (
    <div className="flex h-8 shrink-0 items-center border-b border-border bg-background">
      <div className="flex items-center gap-1.5 px-2.5">
        <Logo className="size-4" />
        <span className="pr-1 text-[12.5px] font-medium tracking-tight">Tomorrow Flow</span>
      </div>
      <Menu label="File">
        <DropdownMenuItem onSelect={() => void chooseRepository()}>Open Repository</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void initRepository()}>Create Repository</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => openDialog("clone")}>Clone Repository</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={!hasRepo} onSelect={() => void closeCurrentTab()}>
          Close Tab
        </DropdownMenuItem>
      </Menu>
      <Menu label="View">
        <DropdownMenuItem onSelect={() => setView("changes")}>Changes</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setView("history")}>All Commits</DropdownMenuItem>
        <DropdownMenuItem onSelect={toggleSidebar}>Toggle Sidebar</DropdownMenuItem>
        <DropdownMenuItem onSelect={toggleGitOutput}>Git Output</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => openDialog("search")}>Search</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => openDialog("palette")}>Quick Launch</DropdownMenuItem>
      </Menu>
      <Menu label="Repository">
        <DropdownMenuItem disabled={!hasRepo} onSelect={() => void fetchRemote()}>
          Fetch
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!hasRepo} onSelect={() => void pullRemote()}>
          Pull
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!hasRepo} onSelect={() => void pullRemote(true)}>
          Pull with rebase
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!hasRepo} onSelect={() => void pushRemote()}>
          Push
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!hasRepo} onSelect={() => void pushRemote(true)}>
          Force push
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={!hasRepo} onSelect={() => openDialog("createBranch")}>
          New Branch
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!hasRepo} onSelect={() => openDialog("merge")}>
          Merge
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!hasRepo} onSelect={() => openDialog("compare")}>
          Compare Branches
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!hasRepo} onSelect={() => void continueOperation()}>
          Continue
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!hasRepo} onSelect={() => void openTerminal()}>
          Open in Terminal
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={!hasRepo} onSelect={() => openGitFlow("init")}>
          {flow.initialized ? "Git Flow Settings" : "Initialize Git Flow"}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!hasRepo} onSelect={() => openGitFlow("start", "feature")}>
          Start Feature
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!hasRepo} onSelect={() => openGitFlow("start", "release")}>
          Start Release
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!hasRepo} onSelect={() => openGitFlow("start", "hotfix")}>
          Start Hotfix
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!hasRepo || !currentKind} onSelect={() => openGitFlow("finish")}>
          Finish {currentKind ? flowKindLabel(currentKind) : "Current Branch"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={!hasRepo} onSelect={() => openDialog("stash")}>
          Stash
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!hasRepo} onSelect={() => openDialog("remotes")}>
          Remotes
        </DropdownMenuItem>
      </Menu>
      <Menu label="Window">
        <DropdownMenuItem onSelect={() => void persistTheme("dark")}>Dark</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void persistTheme("light")}>Light</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void persistTheme("system")}>System</DropdownMenuItem>
      </Menu>
      <Menu label="Help">
        <DropdownMenuItem onSelect={() => openDialog("settings")}>Settings</DropdownMenuItem>
        <DropdownMenuItem disabled>Shortcuts {mod}+K</DropdownMenuItem>
      </Menu>
      <div
        className="h-full min-w-8 flex-1"
        data-tauri-drag-region
        onDoubleClick={() => void getCurrentWindow().toggleMaximize()}
      />
      <WindowControls />
    </div>
  );
}
