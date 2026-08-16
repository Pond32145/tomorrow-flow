import { invoke } from "@tauri-apps/api/core";
import type {
  AppSettings,
  CommitDetail,
  CommitSummary,
  FileDiff,
  GitIdentity,
  GitFlowConfig,
  GraphCommit,
  PlatformInfo,
  RecentRepository,
  RemoteInfo,
  RepoStatus,
  RepositoryInfo,
  SearchResults,
  StashEntry,
  AccountsState,
  SshKeyInfo,
} from "@/types/git";
import { toCommandError } from "@/types/git";

async function call<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  try {
    return await invoke<T>(command, args);
  } catch (error) {
    throw toCommandError(error);
  }
}

export const gitApi = {
  getPlatform: () => call<PlatformInfo>("get_platform"),
  listRecent: () => call<RecentRepository[]>("list_recent_repositories"),
  openRepository: (path: string) => call<RepositoryInfo>("open_repository", { path }),
  removeRecent: (path: string) =>
    call<RecentRepository[]>("remove_recent_repository", { path }),
  cloneRepository: (url: string, destination: string) =>
    call<RepositoryInfo>("clone_repository", { url, destination }),
  getStatus: (path: string) => call<RepoStatus>("get_status", { path }),
  stageFiles: (path: string, paths: string[]) =>
    call<RepoStatus>("stage_files", { path, paths }),
  unstageFiles: (path: string, paths: string[]) =>
    call<RepoStatus>("unstage_files", { path, paths }),
  discardFiles: (path: string, paths: string[], mode: "unstaged" | "staged" | "untracked") =>
    call<RepoStatus>("discard_files", { path, paths, mode }),
  stageAll: (path: string) => call<RepoStatus>("stage_all", { path }),
  unstageAll: (path: string) => call<RepoStatus>("unstage_all", { path }),
  commit: (path: string, message: string) => call<RepoStatus>("commit", { path, message }),
  getCommits: (path: string, skip = 0, limit = 200) =>
    call<CommitSummary[]>("get_commits", { path, skip, limit }),
  getCommitDetail: (path: string, sha: string) =>
    call<CommitDetail>("get_commit_detail", { path, sha }),
  getWorkingDiff: (path: string, filePath: string, staged: boolean) =>
    call<FileDiff[]>("get_working_diff", { path, filePath, staged }),
  getCommitDiff: (path: string, sha: string, filePath: string) =>
    call<FileDiff[]>("get_commit_diff", { path, sha, filePath }),
  revealPath: (path: string) => call<void>("reveal_path", { path }),
  checkoutBranch: (path: string, name: string) =>
    call<RepoStatus>("checkout_branch", { path, name }),
  trackBranch: (path: string, name: string) =>
    call<RepoStatus>("track_branch", { path, name }),
  createBranch: (path: string, name: string, checkout: boolean, startPoint?: string) =>
    call<RepoStatus>("create_branch", { path, name, checkout, startPoint: startPoint ?? null }),
  renameBranch: (path: string, oldName: string, newName: string) =>
    call<RepoStatus>("rename_branch", { path, oldName, newName }),
  deleteBranch: (path: string, name: string, force: boolean) =>
    call<RepoStatus>("delete_branch", { path, name, force }),
  fetch: (path: string) => call<RepoStatus>("fetch", { path }),
  pull: (path: string, rebase = false) => call<RepoStatus>("pull", { path, rebase }),
  push: (path: string, force = false) => call<RepoStatus>("push", { path, force }),
  mergeBranch: (path: string, name: string) => call<RepoStatus>("merge_branch", { path, name }),
  rebaseOnto: (path: string, name: string) => call<RepoStatus>("rebase_onto", { path, name }),
  abortMerge: (path: string) => call<RepoStatus>("abort_merge", { path }),
  abortRebase: (path: string) => call<RepoStatus>("abort_rebase", { path }),
  abortCherryPick: (path: string) => call<RepoStatus>("abort_cherry_pick", { path }),
  abortRevert: (path: string) => call<RepoStatus>("abort_revert", { path }),
  getGraph: (path: string, skip = 0, limit = 400) =>
    call<GraphCommit[]>("get_graph", { path, skip, limit }),
  stashSave: (path: string, message: string) => call<RepoStatus>("stash_save", { path, message }),
  stashList: (path: string) => call<StashEntry[]>("stash_list", { path }),
  stashApply: (path: string, selector: string) =>
    call<RepoStatus>("stash_apply", { path, selector }),
  stashPop: (path: string, selector: string) => call<RepoStatus>("stash_pop", { path, selector }),
  stashDrop: (path: string, selector: string) => call<RepoStatus>("stash_drop", { path, selector }),
  createTag: (path: string, name: string, sha?: string, message?: string) =>
    call<RepoStatus>("create_tag", { path, name, sha: sha ?? null, message: message ?? null }),
  deleteTag: (path: string, name: string) => call<RepoStatus>("delete_tag", { path, name }),
  listRemotes: (path: string) => call<RemoteInfo[]>("list_remotes", { path }),
  addRemote: (path: string, name: string, url: string) =>
    call<RemoteInfo[]>("add_remote", { path, name, url }),
  removeRemote: (path: string, name: string) => call<RemoteInfo[]>("remove_remote", { path, name }),
  compareBranches: (path: string, from: string, to: string) =>
    call<CommitSummary[]>("compare_branches", { path, from, to }),
  cherryPick: (path: string, sha: string) => call<RepoStatus>("cherry_pick", { path, sha }),
  revertCommit: (path: string, sha: string) => call<RepoStatus>("revert_commit", { path, sha }),
  search: (path: string, query: string) =>
    call<SearchResults>("search_repository", { path, query }),
  getIdentity: (path?: string) => call<GitIdentity>("get_identity", { path: path ?? null }),
  setIdentity: (userName: string, userEmail: string, defaultBranch: string) =>
    call<GitIdentity>("set_identity", { userName, userEmail, defaultBranch }),
  getSettings: () => call<AppSettings>("get_settings"),
  saveSettings: (settings: AppSettings) => call<AppSettings>("save_settings", { settings }),
  listAccounts: () => call<AccountsState>("list_accounts"),
  saveAccount: (provider: string, host: string, username: string, token: string) =>
    call<AccountsState>("save_account", { provider, host, username, token }),
  deleteAccount: (id: string) => call<AccountsState>("delete_account", { id }),
  listSshKeys: () => call<SshKeyInfo[]>("list_ssh_keys"),
  generateSshKey: (comment: string) => call<SshKeyInfo[]>("generate_ssh_key", { comment }),
  addSshKeyToAgent: (path: string) => call<void>("add_ssh_key_to_agent", { path }),
  getGitFlow: (path: string) => call<GitFlowConfig>("get_git_flow", { path }),
  initGitFlow: (path: string, config: GitFlowConfig) =>
    call<RepoStatus>("init_git_flow", { path, config }),
  startGitFlow: (path: string, kind: string, name: string, startPoint?: string) =>
    call<RepoStatus>("start_git_flow", { path, kind, name, startPoint: startPoint ?? null }),
  finishGitFlow: (
    path: string,
    kind: string,
    name: string,
    deleteBranch: boolean,
    push: boolean,
    tag: boolean,
  ) => call<RepoStatus>("finish_git_flow", { path, kind, name, deleteBranch, push, tag }),
  initRepository: (path: string) => call<RepositoryInfo>("init_repository", { path }),
  ignorePaths: (path: string, paths: string[]) =>
    call<RepoStatus>("ignore_paths", { path, paths }),
  amendCommit: (path: string, message: string) =>
    call<RepoStatus>("amend_commit", { path, message }),
  undoCommit: (path: string) => call<RepoStatus>("undo_commit", { path }),
  continueOperation: (path: string) => call<RepoStatus>("continue_operation", { path }),
  takeConflict: (path: string, filePath: string, side: "ours" | "theirs") =>
    call<RepoStatus>("take_conflict", { path, filePath, side }),
  deleteRemoteBranch: (path: string, name: string) =>
    call<RepoStatus>("delete_remote_branch", { path, name }),
  applyHunk: (path: string, patch: string, reverse: boolean) =>
    call<RepoStatus>("apply_hunk", { path, patch, reverse }),
  openTerminal: (path: string) => call<void>("open_terminal", { path }),
};
