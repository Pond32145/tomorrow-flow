import { Group, Panel, Separator } from "react-resizable-panels";
import { GitOutputPanel } from "@/components/layout/git-output-panel";
import { RepoTabs } from "@/components/layout/repo-tabs";
import { Sidebar } from "@/components/layout/sidebar";
import { StatusBar } from "@/components/layout/status-bar";
import { Toolbar } from "@/components/layout/toolbar";
import { CommitDetail } from "@/features/commits/commit-detail";
import { CommitList } from "@/features/commits/commit-list";
import { DiffViewer } from "@/features/diff/diff-viewer";
import { WorkingTree } from "@/features/working-tree/working-tree";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";

function ResizeHandle({ className }: { className?: string }) {
  return (
    <Separator
      className={cn(
        "bg-gutter transition-colors hover:bg-accent/50 data-[separator-active]:bg-accent/60 data-[orientation=horizontal]:h-full data-[orientation=horizontal]:w-1.5 data-[orientation=vertical]:h-1.5 data-[orientation=vertical]:w-full",
        className,
      )}
    />
  );
}

function MainWorkspace() {
  const view = useAppStore((s) => s.view);

  if (view === "history") {
    return (
      <Group orientation="vertical" className="h-full min-h-0" id="history">
        <Panel id="commits" defaultSize="58" minSize="30" className="overflow-hidden">
          <CommitList />
        </Panel>
        <ResizeHandle />
        <Panel id="commit-detail" minSize="22" className="overflow-hidden">
          <CommitDetail />
        </Panel>
      </Group>
    );
  }

  return (
    <Group orientation="horizontal" className="h-full min-h-0" id="changes">
      <Panel id="working-tree" defaultSize="32" minSize="22" maxSize="55" className="overflow-hidden bg-sidebar">
        <WorkingTree />
      </Panel>
      <ResizeHandle />
      <Panel id="diff" minSize="30" className="overflow-hidden bg-background">
        <DiffViewer />
      </Panel>
    </Group>
  );
}

export function AppShell() {
  const sidebarOpen = useAppStore((s) => s.sidebarOpen);
  const gitOutputOpen = useAppStore((s) => s.gitOutputOpen);

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <Toolbar />
      <RepoTabs />
      <Group orientation="horizontal" className="min-h-0 flex-1" id="shell">
        {sidebarOpen ? (
          <>
            <Panel id="sidebar" defaultSize="18" minSize="14" maxSize="36" className="overflow-hidden">
              <Sidebar />
            </Panel>
            <ResizeHandle />
          </>
        ) : null}
        <Panel id="workspace" minSize="40" className="overflow-hidden">
          <Group orientation="vertical" className="h-full min-h-0" id="workspace-stack">
            <Panel id="main" minSize="40" className="overflow-hidden">
              <MainWorkspace />
            </Panel>
            {gitOutputOpen ? (
              <>
                <ResizeHandle />
                <Panel id="git-output" defaultSize="22" minSize="12" maxSize="50" className="overflow-hidden">
                  <GitOutputPanel />
                </Panel>
              </>
            ) : null}
          </Group>
        </Panel>
      </Group>
      <StatusBar />
    </div>
  );
}
