import { useEffect } from "react";
import { AppDialogs } from "@/components/layout/app-dialogs";
import { AppShell } from "@/components/layout/app-shell";
import { ErrorBoundary } from "@/components/layout/error-boundary";
import { MenuBar } from "@/components/layout/menu-bar";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { WelcomeScreen } from "@/features/repository/welcome-screen";
import { bootstrapWorkspace, WorkspaceEffects } from "@/hooks/use-workspace";
import { useAppStore } from "@/stores/app-store";

export default function App() {
  const repository = useAppStore((s) => s.repository);

  useEffect(() => {
    void bootstrapWorkspace();
  }, []);

  return (
    <TooltipProvider delayDuration={250}>
      <div className="flex h-full min-h-[100vh] flex-col border border-border bg-background">
        <ErrorBoundary>
          <MenuBar />
          <div className="min-h-0 flex-1">
            {repository ? <AppShell /> : <WelcomeScreen />}
          </div>
          <AppDialogs />
          <WorkspaceEffects />
          <Toaster />
        </ErrorBoundary>
      </div>
    </TooltipProvider>
  );
}
