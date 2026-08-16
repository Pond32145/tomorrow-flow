export interface CommandError {
  title: string;
  message: string;
  raw: string;
}

export interface RepositoryInfo {
  path: string;
  name: string;
}

export interface RecentRepository {
  path: string;
  name: string;
  lastOpened: string;
}

export interface FileChange {
  path: string;
  originalPath?: string | null;
  indexStatus: string;
  worktreeStatus: string;
}

export interface RepoStatus {
  path: string;
  name: string;
  branch?: string | null;
  upstream?: string | null;
  isDetached: boolean;
  ahead: number;
  behind: number;
  isClean: boolean;
  staged: FileChange[];
  unstaged: FileChange[];
  untracked: FileChange[];
  localBranches: string[];
  remoteBranches: string[];
  tags: string[];
  operation?: string | null;
  gitFlow?: GitFlowConfig | null;
  conflicts?: FileChange[];
}

export interface GitFlowConfig {
  initialized: boolean;
  production: string;
  develop: string;
  featurePrefix: string;
  releasePrefix: string;
  hotfixPrefix: string;
  versionTagPrefix: string;
}

export interface CommitSummary {
  sha: string;
  shortSha: string;
  subject: string;
  authorName: string;
  authorEmail: string;
  timestamp: number;
  refs: string[];
}

export interface CommitDetail {
  commit: CommitSummary;
  body: string;
  files: FileChange[];
}

export interface DiffLine {
  kind: "add" | "delete" | "context" | "meta" | string;
  content: string;
  oldNumber?: number | null;
  newNumber?: number | null;
}

export interface DiffHunk {
  header: string;
  oldStart: number;
  newStart: number;
  lines: DiffLine[];
}

export interface FileDiff {
  path: string;
  oldPath?: string | null;
  status: string;
  hunks: DiffHunk[];
  isBinary: boolean;
}

export interface GitOutputEvent {
  command: string;
  stdout: string;
  stderr: string;
  success: boolean;
  durationMs: number;
}

export interface GitProgressEvent {
  percent: number;
  phase: string;
  detail: string;
}

export interface PlatformInfo {
  os: string;
  gitExecutable: string;
}

export interface GraphCommit {
  sha: string;
  shortSha: string;
  subject: string;
  authorName: string;
  authorEmail: string;
  timestamp: number;
  refs: string[];
  parents: string[];
}

export interface StashEntry {
  index: number;
  selector: string;
  message: string;
  timestamp: number;
}

export interface RemoteInfo {
  name: string;
  fetchUrl: string;
  pushUrl: string;
}

export interface GitIdentity {
  userName: string;
  userEmail: string;
  defaultBranch: string;
}

export interface AppSettings {
  theme: "dark" | "light" | "system" | string;
  gitExecutable: string;
  defaultBranch: string;
  notifications: boolean;
  diffContext: number;
}

export interface HostingAccount {
  id: string;
  provider: string;
  host: string;
  username: string;
  protocol: string;
}

export interface AccountsState {
  helper: string;
  helperLabel: string;
  accounts: HostingAccount[];
}

export interface SshKeyInfo {
  name: string;
  path: string;
  publicKey: string;
}

export interface SearchResults {
  commits: CommitSummary[];
  branches: string[];
  tags: string[];
  files: string[];
  repositories: RecentRepository[];
}

export type FileSource = "staged" | "unstaged" | "untracked" | "commit";

export interface SelectedFile {
  path: string;
  originalPath?: string | null;
  source: FileSource;
}

export function isCommandError(error: unknown): error is CommandError {
  return (
    typeof error === "object" &&
    error !== null &&
    "title" in error &&
    "message" in error
  );
}

export function toCommandError(error: unknown): CommandError {
  if (isCommandError(error)) {
    return error;
  }
  return {
    title: "Unexpected error",
    message: error instanceof Error ? error.message : String(error),
    raw: error instanceof Error ? error.stack ?? error.message : String(error),
  };
}
