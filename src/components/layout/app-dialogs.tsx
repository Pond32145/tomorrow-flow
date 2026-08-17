import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { CreateBranchDialog, RenameBranchDialog, CompareBranchesDialog, CreateTagDialog, MergeBranchDialog } from "@/features/branches/branch-dialogs";
import { GitFlowFinishDialog, GitFlowInitDialog, GitFlowStartDialog } from "@/features/flow/git-flow-dialogs";
import { RemotesDialog } from "@/features/remotes/remotes-dialog";
import { CommandPalette, GlobalSearch, useAppShortcuts } from "@/features/search/overlays";
import { SettingsDialog } from "@/features/settings/settings-dialog";
import { StashDialog } from "@/features/stash/stash-dialog";
import { CloneDialog } from "@/components/repository/clone-dialog";
import { AuthDialog } from "@/components/repository/auth-dialog";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { operationHintFromTitle, recoveryActionsForTitle, type RecoveryAction } from "@/lib/recovery";
import { useWorkspace } from "@/hooks/use-workspace";
import { useAppStore } from "@/stores/app-store";
import { useDialogStore } from "@/stores/dialog-store";
import { useState } from "react";

export function ConfirmDialog() {
  const open = useDialogStore((s) => s.confirmOpen);
  const options = useDialogStore((s) => s.confirmOptions);
  const closeConfirm = useDialogStore((s) => s.closeConfirm);

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && closeConfirm(false)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{options?.title}</AlertDialogTitle>
          <AlertDialogDescription>{options?.message}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => closeConfirm(false)}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className={cn(options?.danger && buttonVariants({ variant: "danger" }))}
            onClick={() => closeConfirm(true)}
          >
            {options?.confirmLabel ?? "Confirm"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function GitErrorDialog() {
  const open = useDialogStore((s) => s.errorOpen);
  const title = useDialogStore((s) => s.errorTitle);
  const message = useDialogStore((s) => s.errorMessage);
  const raw = useDialogStore((s) => s.errorRaw);
  const closeError = useDialogStore((s) => s.closeError);
  const openDialog = useDialogStore((s) => s.openDialog);
  const setGitOutputOpen = useAppStore((s) => s.setGitOutputOpen);
  const setView = useAppStore((s) => s.setView);
  const hasRepo = useAppStore((s) => Boolean(s.repository));
  const { pullRemote, fetchRemote, abortOperation, continueOperation, retryRemoteAuth } = useWorkspace();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const actions = hasRepo ? recoveryActionsForTitle(title) : recoveryActionsForTitle(title).filter(
    (action) => action === "openSettingsGit" || action === "openSettingsAccounts",
  );

  function run(action: RecoveryAction) {
    closeError();
    if (action === "openSettingsGit") {
      openDialog("settings", { section: "Git" });
      return;
    }
    if (action === "openSettingsAccounts") {
      openDialog("settings", { section: "Accounts" });
      return;
    }
    if (action === "showConflicts") {
      setView("changes");
      return;
    }
    if (action === "fetch") {
      void fetchRemote();
      return;
    }
    if (action === "pull") {
      void pullRemote();
      return;
    }
    if (action === "continue") {
      void continueOperation();
      return;
    }
    if (action === "abort") {
      void abortOperation(operationHintFromTitle(title));
      return;
    }
    if (action === "retryAuth") {
      void retryRemoteAuth();
    }
  }

  const actionLabel: Record<RecoveryAction, string> = {
    openSettingsGit: "Open Settings",
    openSettingsAccounts: "Open Accounts",
    showConflicts: "Show Conflicts",
    fetch: "Fetch",
    pull: "Pull Changes",
    abort: "Abort",
    continue: "Continue",
    retryAuth: "Retry Auth",
  };

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setDetailsOpen(false);
          closeError();
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{message}</AlertDialogDescription>
        </AlertDialogHeader>
        {raw ? (
          <div className="mt-3">
            <button
              type="button"
              className="text-[12px] text-muted hover:text-foreground"
              onClick={() => setDetailsOpen((value) => !value)}
            >
              {detailsOpen ? "Hide details" : "Show details"}
            </button>
            {detailsOpen ? (
              <pre className="mt-2 max-h-28 overflow-auto rounded-md border border-border bg-background p-2 font-mono text-[11px] leading-4 text-muted">
                {raw}
              </pre>
            ) : null}
          </div>
        ) : null}
        <AlertDialogFooter className="flex-wrap">
          <AlertDialogCancel onClick={closeError}>Close</AlertDialogCancel>
          {actions.map((action) => (
            <AlertDialogAction
              key={action}
              className={cn(action === "abort" && buttonVariants({ variant: "danger" }))}
              onClick={() => run(action)}
            >
              {actionLabel[action]}
            </AlertDialogAction>
          ))}
          {hasRepo ? (
            <AlertDialogAction
              className={buttonVariants({ variant: "ghost" })}
              onClick={() => {
                setGitOutputOpen(true);
                closeError();
              }}
            >
              View Git Output
            </AlertDialogAction>
          ) : null}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function AppDialogs() {
  useAppShortcuts();
  return (
    <>
      <ConfirmDialog />
      <GitErrorDialog />
      <AuthDialog />
      <CloneDialog />
      <CreateBranchDialog />
      <RenameBranchDialog />
      <CompareBranchesDialog />
      <MergeBranchDialog />
      <CreateTagDialog />
      <GitFlowInitDialog />
      <GitFlowStartDialog />
      <GitFlowFinishDialog />
      <StashDialog />
      <RemotesDialog />
      <SettingsDialog />
      <CommandPalette />
      <GlobalSearch />
    </>
  );
}
