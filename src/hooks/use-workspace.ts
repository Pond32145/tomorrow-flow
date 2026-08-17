import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { openPath } from "@tauri-apps/plugin-opener";
import { useCallback, useEffect } from "react";
import { toast } from "sonner";
import { gitApi } from "@/lib/git";
import { joinPath } from "@/lib/format";
import { shouldRefreshBeforeError } from "@/lib/recovery";
import { parseGitRemote } from "@/lib/remote";
import { useAppStore } from "@/stores/app-store";
import { useDialogStore } from "@/stores/dialog-store";
import { useGitOutputStore } from "@/stores/git-output-store";
import { loadSettings, notifyEnabled } from "@/stores/settings-store";
import {
  toCommandError,
  type GitFlowConfig,
  type GitOutputEvent,
  type GitProgressEvent,
  type RepoStatus,
  type SelectedFile,
} from "@/types/git";

function handleError(error: unknown, fallbackTitle = "Git operation failed") {
  const parsed = toCommandError(error);
  void presentError(parsed, fallbackTitle);
  return parsed;
}

async function presentError(
  parsed: ReturnType<typeof toCommandError>,
  fallbackTitle: string,
) {
  const title = parsed.title || fallbackTitle;
  if (shouldRefreshBeforeError(title)) {
    const path = useAppStore.getState().repository?.path;
    if (path) {
      await silentRefresh(path);
    }
  }
  if (notifyEnabled()) {
    toast.error(title);
  }
  useDialogStore.getState().showError(title, parsed.message, parsed.raw);
}

async function refreshStatus(path?: string) {
  const store = useAppStore.getState();
  const repoPath = path ?? store.repository?.path;
  if (!repoPath) {
    return;
  }
  store.setStatusLoading(true);
  store.setStatusError(null);
  try {
    const status = await gitApi.getStatus(repoPath);
    useAppStore.getState().setStatus(status);
    syncWorkingTreeSelection(status);
    const stashes = await gitApi.stashList(repoPath).catch(() => []);
    useAppStore.getState().setStashes(stashes);
  } catch (error) {
    const parsed = toCommandError(error);
    useAppStore.getState().setStatusError(parsed.message);
  } finally {
    useAppStore.getState().setStatusLoading(false);
  }
}

async function silentRefresh(path: string) {
  try {
    const prev = useAppStore.getState().status;
    const status = await gitApi.getStatus(path);
    if (useAppStore.getState().pendingOperation || useAppStore.getState().repository?.path !== path) {
      return;
    }
    useAppStore.getState().setStatus(status);
    syncWorkingTreeSelection(status);
    const changed =
      prev?.branch !== status.branch ||
      prev?.ahead !== status.ahead ||
      prev?.behind !== status.behind ||
      prev?.operation !== status.operation;
    if (changed) {
      await Promise.all([loadCommits(path), loadGraph(path)]);
    }
  } catch {
    // Background refresh should not interrupt the user.
  }
}

async function loadCommits(path?: string, selectHead = false) {
  const store = useAppStore.getState();
  const repoPath = path ?? store.repository?.path;
  if (!repoPath) {
    return;
  }
  store.setCommitsLoading(true);
  store.setCommitsError(null);
  try {
    const commits = await gitApi.getCommits(repoPath, 0, 250);
    const next = useAppStore.getState();
    next.setCommits(commits);
    if (selectHead || !next.selectedCommitSha) {
      next.setSelectedCommitSha(commits[0]?.sha ?? null);
    }
  } catch (error) {
    const parsed = toCommandError(error);
    useAppStore.getState().setCommitsError(parsed.message);
  } finally {
    useAppStore.getState().setCommitsLoading(false);
  }
}

async function loadGraph(path?: string) {
  const store = useAppStore.getState();
  const repoPath = path ?? store.repository?.path;
  if (!repoPath) {
    return;
  }
  store.setGraphLoading(true);
  try {
    store.setGraph(await gitApi.getGraph(repoPath, 0, 400));
  } catch {
    useAppStore.getState().setGraph([]);
  } finally {
    useAppStore.getState().setGraphLoading(false);
  }
}

function syncWorkingTreeSelection(status: RepoStatus | null) {
  if (!status) {
    return;
  }
  const selected = useAppStore.getState().selectedFile;
  if (!selected || selected.source === "commit") {
    return;
  }
  if (status.staged.some((file) => file.path === selected.path)) {
    if (selected.source !== "staged") {
      useAppStore.getState().setSelectedFile({ ...selected, source: "staged" });
    }
    return;
  }
  if (status.unstaged.some((file) => file.path === selected.path)) {
    if (selected.source !== "unstaged") {
      useAppStore.getState().setSelectedFile({ ...selected, source: "unstaged" });
    }
    return;
  }
  if (status.untracked.some((file) => file.path === selected.path)) {
    if (selected.source !== "untracked") {
      useAppStore.getState().setSelectedFile({ ...selected, source: "untracked" });
    }
    return;
  }
  if ((status.conflicts ?? []).some((file) => file.path === selected.path)) {
    if (selected.source !== "unstaged") {
      useAppStore.getState().setSelectedFile({ ...selected, source: "unstaged" });
    }
    return;
  }
  useAppStore.getState().setSelectedFile(null);
}

async function runMutation(label: string, success: string | null, action: () => Promise<RepoStatus | void>) {
  const store = useAppStore.getState();
  store.setPendingOperation(label);
  try {
    const status = await action();
    if (status) {
      useAppStore.getState().setStatus(status);
      syncWorkingTreeSelection(status);
    } else {
      await refreshStatus();
    }
    if (success && notifyEnabled()) {
      toast.success(success);
    }
  } catch (error) {
    handleError(error);
  } finally {
    useAppStore.getState().setPendingOperation(null);
  }
}

export function WorkspaceEffects() {
  const repoPath = useAppStore((s) => s.repository?.path);
  const selectedFile = useAppStore((s) => s.selectedFile);
  const selectedCommitSha = useAppStore((s) => s.selectedCommitSha);
  const view = useAppStore((s) => s.view);
  const addOutput = useGitOutputStore((s) => s.add);
  const dirtyKey = useAppStore(
    (s) =>
      `${s.status?.staged.length}:${s.status?.unstaged.length}:${s.status?.untracked.length}:${s.status?.conflicts?.length}:${s.status?.operation}`,
  );

  useEffect(() => {
    let unlistenOutput: (() => void) | undefined;
    let unlistenProgress: (() => void) | undefined;
    void listen<GitOutputEvent>("git-output", (event) => {
      addOutput(event.payload);
    })
      .then((fn) => {
        unlistenOutput = fn;
      })
      .catch(() => {
        // Git output is optional during startup.
      });
    void listen<GitProgressEvent>("git-progress", (event) => {
      if (!useAppStore.getState().pendingOperation) {
        return;
      }
      useAppStore.getState().setPendingProgress(event.payload.percent, event.payload.phase);
    })
      .then((fn) => {
        unlistenProgress = fn;
      })
      .catch(() => {
        // Progress is optional during startup.
      });
    return () => {
      unlistenOutput?.();
      unlistenProgress?.();
    };
  }, [addOutput]);

  useEffect(() => {
    if (!repoPath || !selectedFile) {
      if (useAppStore.getState().diffs.length > 0) {
        useAppStore.getState().setDiffs([]);
      }
      return;
    }

    let cancelled = false;
    const store = useAppStore.getState();
    store.setDiffLoading(true);
    store.setDiffError(null);

    const request =
      selectedFile.source === "commit" && selectedCommitSha
        ? gitApi.getCommitDiff(repoPath, selectedCommitSha, selectedFile.path)
        : gitApi.getWorkingDiff(repoPath, selectedFile.path, selectedFile.source === "staged");

    void request
      .then((diffs) => {
        if (!cancelled) {
          useAppStore.getState().setDiffs(diffs);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          useAppStore.getState().setDiffError(toCommandError(error).message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          useAppStore.getState().setDiffLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [repoPath, selectedFile, selectedCommitSha, dirtyKey]);

  useEffect(() => {
    if (!repoPath || !selectedCommitSha || view !== "history") {
      return;
    }
    let cancelled = false;
    useAppStore.getState().setCommitDetailLoading(true);
    void gitApi
      .getCommitDetail(repoPath, selectedCommitSha)
      .then((detail) => {
        if (!cancelled) {
          useAppStore.getState().setCommitDetail(detail);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled && notifyEnabled()) {
          toast.error(toCommandError(error).title || "Could not load commit");
        }
      })
      .finally(() => {
        if (!cancelled) {
          useAppStore.getState().setCommitDetailLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [repoPath, selectedCommitSha, view]);

  useEffect(() => {
    if (!repoPath) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      if (useAppStore.getState().pendingOperation) return;
      void silentRefresh(repoPath);
    }, 2500);
    return () => window.clearInterval(id);
  }, [repoPath]);

  return null;
}

export function useWorkspace() {
  const chooseRepository = useCallback(async () => {
    const selected = await openDialog({
      directory: true,
      multiple: false,
      title: "Open Repository",
    });
    if (typeof selected === "string" && selected) {
      await openRepository(selected);
    }
  }, []);

  return {
    openRepository,
    chooseRepository,
    cloneRepository,
    closeRepository,
    closeCurrentTab,
    refreshStatus,
    loadCommits,
    loadGraph,
    stageFiles,
    unstageFiles,
    discardFiles,
    stageAll,
    unstageAll,
    commit,
    selectFile,
    selectCommit,
    copyText,
    reveal,
    revealRepoPath,
    checkoutBranch,
    trackBranch,
    createBranch,
    renameBranch,
    deleteBranch,
    fetchRemote,
    pullRemote,
    pushRemote,
    mergeBranch,
    rebaseOnto,
    stashSave,
    stashApply,
    stashPop,
    stashDrop,
    createTag,
    deleteTag,
    cherryPick,
    revertCommit,
    abortOperation,
    continueOperation,
    retryRemoteAuth,
    openFile,
    initGitFlow,
    startGitFlow,
    finishGitFlow,
    initRepository,
    ignorePaths,
    amendCommit,
    undoCommit,
    takeConflict,
    deleteRemoteBranch,
    applyHunk,
    openTerminal,
  };
}

export async function openRepository(path: string) {
  const store = useAppStore.getState();
  store.setPendingOperation("Opening repository");
  try {
    const repo = await gitApi.openRepository(path);
    store.setRepository(repo);
    store.addOpenTab(repo.path);
    store.setRecents(await gitApi.listRecent());
    store.setSelectedFile(null);
    store.setSelectedCommitSha(null);
    store.setView("history");
    await setWindowTitle(`${repo.name} — Tomorrow Flow`);
    await refreshStatus(repo.path);
    await loadCommits(repo.path, true);
    await loadGraph(repo.path);
  } catch (error) {
    handleError(error, "Could not open repository");
  } finally {
    useAppStore.getState().setPendingOperation(null);
  }
}

export async function cloneRepository(url: string, destination: string, retried = false) {
  const store = useAppStore.getState();
  store.setPendingOperation("Cloning repository");
  try {
    const repo = await gitApi.cloneRepository(url, destination);
    store.setRepository(repo);
    store.addOpenTab(repo.path);
    store.setRecents(await gitApi.listRecent());
    store.setSelectedFile(null);
    store.setSelectedCommitSha(null);
    store.setView("history");
    await setWindowTitle(`${repo.name} — Tomorrow Flow`);
    await refreshStatus(repo.path);
    await loadCommits(repo.path, true);
    await loadGraph(repo.path);
    if (notifyEnabled()) {
      toast.success("Repository cloned");
    }
  } catch (error) {
    useAppStore.getState().setPendingOperation(null);
    if (!retried && (await promptAndSaveCredentials(url, error))) {
      await cloneRepository(url, destination, true);
      return;
    }
    handleError(error, "Clone failed");
    throw error;
  } finally {
    useAppStore.getState().setPendingOperation(null);
  }
}

export async function closeRepository() {
  useAppStore.getState().closeRepository();
  await setWindowTitle("Tomorrow Flow");
}

export async function closeCurrentTab() {
  const store = useAppStore.getState();
  const current = store.repository?.path;
  if (!current) {
    await closeRepository();
    return;
  }
  const remaining = (store.openTabs ?? []).filter((path) => path !== current);
  store.removeOpenTab(current);
  if (remaining[0]) {
    await openRepository(remaining[0]);
    return;
  }
  await closeRepository();
}

async function setWindowTitle(title: string) {
  try {
    await getCurrentWindow().setTitle(title);
  } catch {
    // Title is cosmetic; never block repository operations on it.
  }
}

async function stageFiles(paths: string[]) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  await runMutation("Staging", null, () => gitApi.stageFiles(path, paths));
}

async function unstageFiles(paths: string[]) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  await runMutation("Unstaging", null, () => gitApi.unstageFiles(path, paths));
}

async function discardFiles(paths: string[], mode: "unstaged" | "staged" | "untracked") {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  const confirmed = await useDialogStore.getState().askConfirm({
    title: mode === "untracked" ? "Delete untracked files?" : "Discard changes?",
    message:
      mode === "untracked"
        ? `${paths.join("\n")}\n\nThese files will be permanently deleted.`
        : `${paths.join("\n")}\n\nThis restores the files to the last committed version and cannot be undone.`,
    confirmLabel: mode === "untracked" ? "Delete" : "Discard",
    danger: true,
  });
  if (!confirmed) {
    return;
  }
  await runMutation("Discarding", "Changes discarded", () => gitApi.discardFiles(path, paths, mode));
}

async function stageAll() {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  await runMutation("Staging", null, () => gitApi.stageAll(path));
}

async function unstageAll() {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  await runMutation("Unstaging", null, () => gitApi.unstageAll(path));
}

async function commit(message: string) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  await runMutation("Committing", "Commit created", async () => {
    const status = await gitApi.commit(path, message);
    await loadCommits(path, true);
    await loadGraph(path);
    return status;
  });
}

function selectFile(file: SelectedFile) {
  useAppStore.getState().setSelectedFile(file);
}

function selectCommit(sha: string) {
  useAppStore.getState().setSelectedCommitSha(sha);
}

async function copyText(value: string, success: string) {
  await navigator.clipboard.writeText(value);
  toast.success(success);
}

async function reveal(path: string) {
  try {
    await gitApi.revealPath(path);
  } catch (error) {
    handleError(error);
  }
}

async function revealRepoPath(relative: string) {
  const repo = useAppStore.getState().repository;
  if (!repo) return;
  await reveal(joinPath(repo.path, relative));
}

async function mutateRepo(
  label: string,
  success: string | null,
  action: () => Promise<RepoStatus | void>,
  authRetry = false,
): Promise<boolean> {
  const store = useAppStore.getState();
  const path = store.repository?.path;
  if (!path) return false;
  store.setPendingOperation(label);
  try {
    const status = await action();
    if (status) {
      useAppStore.getState().setStatus(status);
      syncWorkingTreeSelection(status);
    }
    await Promise.all([loadCommits(path), loadGraph(path)]);
    if (success && notifyEnabled()) {
      toast.success(success);
    }
    return true;
  } catch (error) {
    useAppStore.getState().setPendingOperation(null);
    if (authRetry) {
      const remotes = await gitApi.listRemotes(path).catch(() => []);
      const remoteUrl = remotes[0]?.fetchUrl ?? remotes[0]?.pushUrl ?? "";
      if (await promptAndSaveCredentials(remoteUrl, error)) {
        return mutateRepo(label, success, action, false);
      }
    }
    handleError(error);
    return false;
  } finally {
    useAppStore.getState().setPendingOperation(null);
  }
}

async function promptAndSaveCredentials(remoteUrl: string, error: unknown) {
  const parsed = toCommandError(error);
  if (parsed.title !== "Authentication required") {
    return false;
  }
  const target = parseGitRemote(remoteUrl);
  if (!target || target.protocol !== "https") {
    return false;
  }
  const creds = await useDialogStore.getState().askCredentials({
    host: target.host,
    username: "",
  });
  if (!creds) {
    return false;
  }
  await gitApi.saveAccount(target.provider, target.host, creds.username, creds.token);
  if (notifyEnabled()) {
    toast.success(`Saved sign-in for ${target.host}`);
  }
  return true;
}

async function checkoutBranch(name: string) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  await mutateRepo("Checking out", `Checked out ${name}`, () => gitApi.checkoutBranch(path, name));
}

async function trackBranch(name: string) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  await mutateRepo("Tracking branch", `Tracking ${name}`, () => gitApi.trackBranch(path, name));
}

async function createBranch(name: string, checkout: boolean, startPoint?: string) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  await mutateRepo("Creating branch", "Branch created", () =>
    gitApi.createBranch(path, name, checkout, startPoint),
  );
}

async function renameBranch(oldName: string, newName: string) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  await mutateRepo("Renaming branch", "Branch renamed", () =>
    gitApi.renameBranch(path, oldName, newName),
  );
}

async function deleteBranch(name: string) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  const confirmed = await useDialogStore.getState().askConfirm({
    title: `Delete branch ${name}?`,
    message: "This removes the local branch. Unmerged commits may be lost.",
    confirmLabel: "Delete",
    danger: true,
  });
  if (!confirmed) return;
  const store = useAppStore.getState();
  store.setPendingOperation("Deleting branch");
  try {
    const status = await gitApi.deleteBranch(path, name, false);
    useAppStore.getState().setStatus(status);
    await Promise.all([loadCommits(path), loadGraph(path)]);
    if (notifyEnabled()) {
      toast.success("Branch deleted");
    }
  } catch (error) {
    const parsed = toCommandError(error);
    if (parsed.title === "Branch is not fully merged") {
      const force = await useDialogStore.getState().askConfirm({
        title: "Force delete branch?",
        message: `${name} is not fully merged. Delete it anyway?`,
        confirmLabel: "Delete",
        danger: true,
      });
      if (force) {
        await mutateRepo("Deleting branch", "Branch deleted", () =>
          gitApi.deleteBranch(path, name, true),
        );
      }
    } else {
      handleError(error);
    }
  } finally {
    useAppStore.getState().setPendingOperation(null);
  }
}

async function fetchRemote() {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  await mutateRepo("Fetching", "Fetch completed", () => gitApi.fetch(path), true);
}

async function pullRemote(rebase = false) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  await mutateRepo(rebase ? "Pulling (rebase)" : "Pulling", "Pull completed", () => gitApi.pull(path, rebase), true);
}

async function pushRemote(force = false) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  if (force) {
    const confirmed = await useDialogStore.getState().askConfirm({
      title: "Force push?",
      message: "This overwrites the remote branch if your local history has diverged. Tomorrow Flow uses --force-with-lease.",
      confirmLabel: "Force push",
      danger: true,
    });
    if (!confirmed) return;
  }
  await mutateRepo(force ? "Force pushing" : "Pushing", force ? "Force push completed" : "Push completed", () => gitApi.push(path, force), true);
}

async function mergeBranch(name: string) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  const confirmed = await useDialogStore.getState().askConfirm({
    title: `Merge ${name}?`,
    message: `Merge ${name} into the current branch.`,
    confirmLabel: "Merge",
  });
  if (!confirmed) return;
  await mutateRepo("Merging", "Merge completed", () => gitApi.mergeBranch(path, name));
}

async function rebaseOnto(name: string) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  const confirmed = await useDialogStore.getState().askConfirm({
    title: `Rebase onto ${name}?`,
    message: "This rewrites the current branch on top of the selected branch.",
    confirmLabel: "Rebase",
    danger: true,
  });
  if (!confirmed) return;
  await mutateRepo("Rebasing", "Rebase completed", () => gitApi.rebaseOnto(path, name));
}

async function stashSave(message: string) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  await mutateRepo("Stashing", "Changes stashed", () => gitApi.stashSave(path, message));
}

async function stashApply(selector: string) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  await mutateRepo("Applying stash", "Stash applied", () => gitApi.stashApply(path, selector));
}

async function stashPop(selector: string) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  await mutateRepo("Popping stash", "Stash popped", () => gitApi.stashPop(path, selector));
}

async function stashDrop(selector: string) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  const confirmed = await useDialogStore.getState().askConfirm({
    title: "Drop stash?",
    message: "This permanently removes the stash entry.",
    confirmLabel: "Drop",
    danger: true,
  });
  if (!confirmed) return;
  await mutateRepo("Dropping stash", "Stash dropped", () => gitApi.stashDrop(path, selector));
}

async function createTag(name: string, sha?: string, message?: string) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  await mutateRepo("Creating tag", "Tag created", () => gitApi.createTag(path, name, sha, message));
}

async function initGitFlow(config: GitFlowConfig) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return false;
  return mutateRepo("Initializing Git Flow", "Git Flow initialized", () =>
    gitApi.initGitFlow(path, config),
  );
}

async function startGitFlow(kind: string, name: string, startPoint?: string) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return false;
  return mutateRepo("Starting Git Flow", `Started ${kind} ${name} from ${startPoint || "base"}`, () =>
    gitApi.startGitFlow(path, kind, name, startPoint),
  );
}

async function finishGitFlow(
  kind: string,
  name: string,
  deleteBranch: boolean,
  push: boolean,
  tag: boolean,
) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return false;
  try {
    const status = await gitApi.getStatus(path);
    useAppStore.getState().setStatus(status);
    if (status.operation) {
      handleError({
        title: "Cannot finish Git Flow",
        message: `Finish or abort the in-progress ${status.operation} before finishing this branch.`,
        raw: "",
      });
      return false;
    }
    if ((status.conflicts?.length ?? 0) > 0) {
      handleError({
        title: "Merge conflict",
        message: "Resolve conflicts in the working tree before finishing this Git Flow branch.",
        raw: "",
      });
      return false;
    }
  } catch (error) {
    handleError(error);
    return false;
  }
  return mutateRepo("Finishing Git Flow", `Finished ${kind}`, () =>
    gitApi.finishGitFlow(path, kind, name, deleteBranch, push, tag),
  );
}

async function deleteTag(name: string) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  const confirmed = await useDialogStore.getState().askConfirm({
    title: `Delete tag ${name}?`,
    message: "This removes the local tag.",
    confirmLabel: "Delete",
    danger: true,
  });
  if (!confirmed) return;
  await mutateRepo("Deleting tag", "Tag deleted", () => gitApi.deleteTag(path, name));
}

async function cherryPick(sha: string) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  await mutateRepo("Cherry-picking", "Cherry-pick completed", () => gitApi.cherryPick(path, sha));
}

async function revertCommit(sha: string) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  const confirmed = await useDialogStore.getState().askConfirm({
    title: "Revert commit?",
    message: "This creates a new commit that undoes the selected commit.",
    confirmLabel: "Revert",
    danger: true,
  });
  if (!confirmed) return;
  await mutateRepo("Reverting", "Revert completed", () => gitApi.revertCommit(path, sha));
}

async function abortOperation(operationHint?: string) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  await silentRefresh(path);
  const operation = useAppStore.getState().status?.operation || operationHint;
  if (!operation) return;
  const confirmed = await useDialogStore.getState().askConfirm({
    title: `Abort ${operation}?`,
    message: `This stops the in-progress ${operation} and returns the repository to the previous state.`,
    confirmLabel: "Abort",
    danger: true,
  });
  if (!confirmed) return;
  const action =
    operation === "rebase"
      ? () => gitApi.abortRebase(path)
      : operation === "cherry-pick"
        ? () => gitApi.abortCherryPick(path)
        : operation === "revert"
          ? () => gitApi.abortRevert(path)
          : () => gitApi.abortMerge(path);
  await mutateRepo("Aborting", `${operation} aborted`, action);
}

async function continueOperation() {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  await mutateRepo("Continuing", "Operation continued", () => gitApi.continueOperation(path));
}

async function retryRemoteAuth() {
  const path = useAppStore.getState().repository?.path;
  if (!path) {
    useDialogStore.getState().openDialog("settings", { section: "Accounts" });
    return;
  }
  const remotes = await gitApi.listRemotes(path).catch(() => []);
  const remoteUrl = remotes[0]?.fetchUrl ?? remotes[0]?.pushUrl ?? "";
  const target = parseGitRemote(remoteUrl);
  if (!target || target.protocol === "ssh") {
    useDialogStore.getState().openDialog("settings", { section: "Accounts" });
    return;
  }
  const dummy = { title: "Authentication required", message: "", raw: "" };
  await promptAndSaveCredentials(remoteUrl, dummy);
}

async function initRepository() {
  const selected = await openDialog({
    directory: true,
    multiple: false,
    title: "Create Repository",
  });
  if (typeof selected !== "string" || !selected) return;
  const store = useAppStore.getState();
  store.setPendingOperation("Initializing repository");
  try {
    const repo = await gitApi.initRepository(selected);
    store.setRepository(repo);
    store.addOpenTab(repo.path);
    store.setRecents(await gitApi.listRecent());
    store.setSelectedFile(null);
    store.setSelectedCommitSha(null);
    store.setView("changes");
    await refreshStatus(repo.path);
    await loadCommits(repo.path, true);
    await loadGraph(repo.path);
    if (notifyEnabled()) toast.success("Repository created");
  } catch (error) {
    handleError(error, "Could not create repository");
  } finally {
    useAppStore.getState().setPendingOperation(null);
  }
}

async function ignorePaths(paths: string[]) {
  const path = useAppStore.getState().repository?.path;
  if (!path || paths.length === 0) return;
  await mutateRepo("Updating .gitignore", "Added to .gitignore", () => gitApi.ignorePaths(path, paths));
}

async function amendCommit(message: string) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  await mutateRepo("Amending commit", "Commit amended", async () => {
    const status = await gitApi.amendCommit(path, message);
    await loadCommits(path, true);
    await loadGraph(path);
    return status;
  });
}

async function undoCommit() {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  const confirmed = await useDialogStore.getState().askConfirm({
    title: "Undo last commit?",
    message: "This keeps the changes staged. The commit itself is removed from the current branch.",
    confirmLabel: "Undo commit",
    danger: true,
  });
  if (!confirmed) return;
  await mutateRepo("Undoing commit", "Last commit undone", async () => {
    const status = await gitApi.undoCommit(path);
    await loadCommits(path, true);
    await loadGraph(path);
    return status;
  });
}

async function takeConflict(filePath: string, side: "ours" | "theirs") {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  await mutateRepo("Resolving conflict", `Took ${side}`, () => gitApi.takeConflict(path, filePath, side));
}

async function deleteRemoteBranch(name: string) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  const confirmed = await useDialogStore.getState().askConfirm({
    title: `Delete ${name}?`,
    message: "This deletes the branch on the remote.",
    confirmLabel: "Delete remote branch",
    danger: true,
  });
  if (!confirmed) return;
  await mutateRepo("Deleting remote branch", "Remote branch deleted", () => gitApi.deleteRemoteBranch(path, name), true);
}

async function applyHunk(patch: string, reverse: boolean) {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  await mutateRepo(reverse ? "Unstaging hunk" : "Staging hunk", reverse ? "Hunk unstaged" : "Hunk staged", () =>
    gitApi.applyHunk(path, patch, reverse),
  );
}

async function openTerminal() {
  const path = useAppStore.getState().repository?.path;
  if (!path) return;
  try {
    await gitApi.openTerminal(path);
  } catch (error) {
    handleError(error, "Could not open terminal");
  }
}

async function openFile(relative: string) {
  const repo = useAppStore.getState().repository;
  if (!repo) return;
  try {
    await openPath(joinPath(repo.path, relative));
  } catch (error) {
    handleError(error, "Could not open file");
  }
}

export async function bootstrapWorkspace() {
  const store = useAppStore.getState();
  try {
    await Promise.race([
      loadSettings(),
      new Promise((resolve) => {
        window.setTimeout(resolve, 2500);
      }),
    ]);
    void gitApi.listAccounts().catch(() => undefined);
    const [platform, recents] = await Promise.all([gitApi.getPlatform(), gitApi.listRecent()]);
    store.setPlatform(platform);
    store.setRecents(recents);
  } catch (error) {
    store.setStatusError(toCommandError(error).message);
  } finally {
    store.setReady(true);
  }
}
