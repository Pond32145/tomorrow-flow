export type RecoveryAction =
  | "openSettingsGit"
  | "openSettingsAccounts"
  | "showConflicts"
  | "fetch"
  | "pull"
  | "abort"
  | "continue"
  | "retryAuth";

export function recoveryActionsForTitle(title: string): RecoveryAction[] {
  const lower = title.toLowerCase();
  if (lower.includes("identity") || lower === "git not found") {
    return ["openSettingsGit"];
  }
  if (lower.includes("ssh authentication")) {
    return ["openSettingsAccounts"];
  }
  if (lower.includes("authentication required")) {
    return ["retryAuth"];
  }
  if (lower.includes("conflict")) {
    return ["showConflicts", "continue", "abort"];
  }
  if (lower.includes("push failed")) {
    return ["pull", "fetch"];
  }
  if (lower.includes("remote connection")) {
    return ["fetch"];
  }
  return [];
}

export function shouldRefreshBeforeError(title: string) {
  const lower = title.toLowerCase();
  return (
    lower.includes("conflict") ||
    lower.includes("push failed") ||
    lower.includes("authentication") ||
    lower.includes("ssh")
  );
}

export function operationHintFromTitle(title: string) {
  const lower = title.toLowerCase();
  if (lower.includes("rebase")) return "rebase";
  if (lower.includes("cherry")) return "cherry-pick";
  if (lower.includes("revert")) return "revert";
  if (lower.includes("merge") || lower.includes("conflict")) return "merge";
  return undefined;
}
