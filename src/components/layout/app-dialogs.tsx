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
import { useWorkspace } from "@/hooks/use-workspace";
import { useAppStore } from "@/stores/app-store";
import { useDialogStore } from "@/stores/dialog-store";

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
  const setGitOutputOpen = useAppStore((s) => s.setGitOutputOpen);
  const hasRepo = useAppStore((s) => Boolean(s.repository));
  const { pullRemote, abortOperation, continueOperation } = useWorkspace();
  const canPull = hasRepo && title === "Push failed";
  const canAbort = hasRepo && title === "Merge conflict";

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && closeError()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{message}</AlertDialogDescription>
        </AlertDialogHeader>
        {raw ? (
          <pre className="mt-3 max-h-28 overflow-auto rounded-md border border-border bg-background p-2 font-mono text-[11px] leading-4 text-muted">
            {raw}
          </pre>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel onClick={closeError}>Close</AlertDialogCancel>
          {canAbort ? (
            <>
              <AlertDialogAction
                onClick={() => {
                  closeError();
                  void continueOperation();
                }}
              >
                Continue
              </AlertDialogAction>
              <AlertDialogAction
                className={cn(buttonVariants({ variant: "danger" }))}
                onClick={() => {
                  closeError();
                  void abortOperation();
                }}
              >
                Abort
              </AlertDialogAction>
            </>
          ) : null}
          {canPull ? (
            <AlertDialogAction
              onClick={() => {
                closeError();
                void pullRemote();
              }}
            >
              Pull Changes
            </AlertDialogAction>
          ) : null}
          {hasRepo ? (
            <AlertDialogAction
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
