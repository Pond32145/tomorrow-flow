import {
  Archive,
  ArrowDownToLine,
  ArrowUpFromLine,
  Command,
  Download,
  ExternalLink,
  GitBranch,
  GitMerge,
  LoaderCircle,
  Monitor,
  Plus,
  Search,
  TerminalSquare,
} from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { FlowBadge } from "@/components/git/flow-badge";
import { useWorkspace } from "@/hooks/use-workspace";
import { flowKindForBranch, flowKindLabel, gitFlowOf, openGitFlowDialog } from "@/lib/git-flow";
import { modifierLabel } from "@/lib/platform";
import { applyTheme, useSettingsStore } from "@/stores/settings-store";
import { useAppStore } from "@/stores/app-store";
import { useDialogStore } from "@/stores/dialog-store";
import { gitApi } from "@/lib/git";

export function Toolbar() {
  const status = useAppStore((s) => s.status);
  const repository = useAppStore((s) => s.repository);
  const pending = useAppStore((s) => s.pendingOperation);
  const pendingPercent = useAppStore((s) => s.pendingPercent);
  const pendingPhase = useAppStore((s) => s.pendingPhase);
  const platform = useAppStore((s) => s.platform);
  const toggleGitOutput = useAppStore((s) => s.toggleGitOutput);
  const openDialog = useDialogStore((s) => s.openDialog);
  const settings = useSettingsStore((s) => s.settings);
  const setSettings = useSettingsStore((s) => s.setSettings);
  const { fetchRemote, pullRemote, pushRemote, reveal, chooseRepository, openTerminal } = useWorkspace();
  const mod = modifierLabel(platform?.os ?? "linux");
  const busy = Boolean(pending);
  const flow = gitFlowOf(status);
  const currentKind = status?.branch ? flowKindForBranch(status.branch, flow) : null;
  const flowBadge = currentKind
    ? { role: currentKind, label: flowKindLabel(currentKind) }
    : flow.initialized && status?.branch === flow.production
      ? { role: "production" as const, label: "Production" }
      : flow.initialized && status?.branch === flow.develop
        ? { role: "develop" as const, label: "Develop" }
        : null;

  async function cycleTheme() {
    const order = ["dark", "light", "system"] as const;
    const index = order.indexOf(settings.theme as (typeof order)[number]);
    const theme = order[(index + 1) % order.length];
    const saved = await gitApi.saveSettings({ ...settings, theme });
    setSettings(saved);
    applyTheme(saved.theme);
  }

  return (
    <header className="flex h-[52px] items-center gap-0.5 border-b border-border bg-background px-1">
      <ToolButton icon={<Command />} label="Launch" hint={`${mod}+K`} onClick={() => openDialog("palette")} />
      <ToolButton icon={<Download />} label="Fetch" hint={`${mod}+Shift+F`} disabled={busy} onClick={() => void fetchRemote()} />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            disabled={busy}
            className="flex h-[48px] w-[58px] flex-col items-center justify-center gap-0.5 rounded-sm text-[11px] text-foreground/85 hover:bg-hover disabled:opacity-40"
          >
            <ArrowDownToLine className="size-4" />
            Pull
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem disabled={!repository || busy} onSelect={() => void pullRemote()}>
            Pull
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!repository || busy} onSelect={() => void pullRemote(true)}>
            Pull with rebase
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            disabled={busy}
            className="flex h-[48px] w-[58px] flex-col items-center justify-center gap-0.5 rounded-sm text-[11px] text-foreground/85 hover:bg-hover disabled:opacity-40"
          >
            <ArrowUpFromLine className="size-4" />
            Push
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem disabled={!repository || busy} onSelect={() => void pushRemote()}>
            Push
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!repository || busy} onSelect={() => void pushRemote(true)}>
            Force push
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ToolButton icon={<Archive />} label="Stash" hint="Stash" disabled={busy} onClick={() => openDialog("stash")} />

      <div className="mx-3 flex min-w-0 flex-1 items-center justify-center">
        <button
          type="button"
          className="flex max-w-[460px] items-center gap-2 truncate rounded-md px-2 py-1 hover:bg-hover"
          onClick={() => void chooseRepository()}
        >
          <span className="truncate text-[13px] font-medium">{repository?.name ?? "Repository"}</span>
          <span className="text-muted">/</span>
          <GitBranch className="size-3.5 shrink-0 text-accent" />
          <span className="truncate text-[13px]">
            {status?.isDetached ? "HEAD" : status?.branch ?? "No branch"}
          </span>
          {flowBadge ? (
            <FlowBadge role={flowBadge.role} dot>
              {flowBadge.label}
            </FlowBadge>
          ) : null}
          {status && status.ahead > 0 ? <span className="text-[11px] text-accent">↑{status.ahead}</span> : null}
          {status && status.behind > 0 ? <span className="text-[11px] text-warning">↓{status.behind}</span> : null}
        </button>
      </div>

      {pending ? (
        <span
          className="mr-2 inline-flex min-w-[108px] flex-col items-end justify-center gap-1 text-[12px] text-muted"
          title={pendingPhase ?? pending}
        >
          <span className="inline-flex items-center gap-1.5">
            <LoaderCircle className="size-3 animate-spin" />
            <span className="tabular-nums text-foreground">
              {pending} {pendingPercent ?? 0}%
            </span>
          </span>
          <span className="h-0.5 w-[108px] overflow-hidden rounded-full bg-border">
            <span
              className="block h-full bg-accent transition-[width] duration-150"
              style={{ width: `${Math.max(pendingPercent ?? 0, 4)}%` }}
            />
          </span>
        </span>
      ) : null}

      <ToolButton icon={<Plus />} label="Branch" hint="New branch" onClick={() => openDialog("createBranch")} />
      <ToolButton icon={<GitMerge />} label="Merge" hint="Merge into current" disabled={busy} onClick={() => openDialog("merge")} />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex h-[48px] w-[58px] flex-col items-center justify-center gap-0.5 rounded-sm text-[11px] text-foreground/85 hover:bg-hover"
          >
            <GitBranch className="size-4" />
            Git Flow
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem disabled={!repository} onSelect={() => openGitFlowDialog("init")}>
            {flow.initialized ? "Git Flow Settings" : "Initialize Git Flow"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={!repository} onSelect={() => openGitFlowDialog("start", "feature")}>
            Start Feature
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!repository} onSelect={() => openGitFlowDialog("start", "release")}>
            Start Release
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!repository} onSelect={() => openGitFlowDialog("start", "hotfix")}>
            Start Hotfix
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            disabled={!repository || !currentKind}
            onSelect={() => openGitFlowDialog("finish", currentKind ?? "feature")}
          >
            Finish {currentKind ? flowKindLabel(currentKind) : "Current"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex h-[48px] w-[58px] flex-col items-center justify-center gap-0.5 rounded-sm text-[11px] text-foreground/85 hover:bg-hover"
          >
            <ExternalLink className="size-4" />
            Open in
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem disabled={!repository} onSelect={() => repository && void reveal(repository.path)}>
            Show in file manager
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!repository} onSelect={() => void openTerminal()}>
            Terminal
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ToolButton icon={<TerminalSquare />} label="Console" hint="Git output" onClick={toggleGitOutput} />
      <ToolButton icon={<Monitor />} label="Theme" hint="Appearance" onClick={() => void cycleTheme()} />
      <ToolButton icon={<Search />} label="Search" hint={`${mod}+P`} onClick={() => openDialog("search")} />
    </header>
  );
}

function ToolButton({
  icon,
  label,
  hint,
  disabled,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  hint: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          disabled={disabled}
          onClick={onClick}
          className="h-[48px] w-[58px] flex-col gap-0.5 rounded-sm px-0 text-[11px] font-normal [&_svg]:size-4"
        >
          {icon}
          {label}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{hint}</TooltipContent>
    </Tooltip>
  );
}
