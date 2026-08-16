import { FolderOpen, GitBranch, Plus } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { Button } from "@/components/ui/button";
import { revealLabel } from "@/lib/platform";
import { useWorkspace } from "@/hooks/use-workspace";
import { useAppStore } from "@/stores/app-store";
import { useDialogStore } from "@/stores/dialog-store";
import { gitApi } from "@/lib/git";
import type { RecentRepository } from "@/types/git";

export function WelcomeScreen() {
  const recents = useAppStore((s) => s.recents);
  const platform = useAppStore((s) => s.platform);
  const setRecents = useAppStore((s) => s.setRecents);
  const setCloneOpen = useDialogStore((s) => s.setCloneOpen);
  const { chooseRepository, openRepository, copyText, reveal, initRepository } = useWorkspace();

  async function removeRecent(item: RecentRepository) {
    const next = await gitApi.removeRecent(item.path);
    setRecents(next);
  }

  return (
    <div className="flex h-full items-center justify-center bg-background">
      <div className="w-[420px] px-4">
        <div className="mb-8 flex items-center gap-2.5">
          <Logo className="size-6" />
          <div>
            <div className="text-[15px] font-medium tracking-tight">Tomorrow Flow</div>
            <div className="text-[12px] text-muted">Your Git workspace</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="accent" onClick={() => void chooseRepository()}>
            <FolderOpen />
            Open Repository
          </Button>
          <Button onClick={() => void initRepository()}>
            <Plus />
            Create Repository
          </Button>
          <Button onClick={() => setCloneOpen(true)}>
            <GitBranch />
            Clone Repository
          </Button>
        </div>

        <div className="mt-8">
          <div className="mb-2 text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
            Recent Repositories
          </div>
          {recents.length === 0 ? (
            <p className="text-[12.5px] text-muted">Repositories you open will appear here.</p>
          ) : (
            <div className="divide-y divide-border border-y border-border">
              {recents.map((item) => (
                <ContextMenu key={item.path}>
                  <ContextMenuTrigger asChild>
                    <button
                      type="button"
                      onClick={() => void openRepository(item.path)}
                      className="flex w-full items-center justify-between gap-3 py-2 text-left hover:bg-hover"
                    >
                      <span className="truncate text-[13px]">{item.name}</span>
                      <span className="max-w-[220px] truncate font-mono text-[11px] text-muted">
                        {item.path}
                      </span>
                    </button>
                  </ContextMenuTrigger>
                  <ContextMenuContent>
                    <ContextMenuItem onSelect={() => void openRepository(item.path)}>
                      Open
                    </ContextMenuItem>
                    <ContextMenuItem onSelect={() => void reveal(item.path)}>
                      {revealLabel(platform?.os ?? "linux")}
                    </ContextMenuItem>
                    <ContextMenuItem onSelect={() => void copyText(item.path, "Path copied")}>
                      Copy Path
                    </ContextMenuItem>
                    <ContextMenuSeparator />
                    <ContextMenuItem danger onSelect={() => void removeRecent(item)}>
                      Remove from Recent
                    </ContextMenuItem>
                  </ContextMenuContent>
                </ContextMenu>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
