import type { GitFlowConfig, RepoStatus } from "@/types/git";
import { useAppStore } from "@/stores/app-store";
import { useDialogStore } from "@/stores/dialog-store";

export type GitFlowKind = "feature" | "release" | "hotfix";

export const DEFAULT_GIT_FLOW: GitFlowConfig = {
  initialized: false,
  production: "main",
  develop: "develop",
  featurePrefix: "feature/",
  releasePrefix: "release/",
  hotfixPrefix: "hotfix/",
  versionTagPrefix: "v",
};

export function gitFlowOf(status?: RepoStatus | null): GitFlowConfig {
  return status?.gitFlow ?? DEFAULT_GIT_FLOW;
}

export function localNameFromRemote(remoteRef: string): string {
  const index = remoteRef.indexOf("/");
  return index === -1 ? remoteRef : remoteRef.slice(index + 1);
}

export function flowKindForBranch(name: string, flow: GitFlowConfig): GitFlowKind | null {
  if (name.startsWith(flow.featurePrefix)) return "feature";
  if (name.startsWith(flow.releasePrefix)) return "release";
  if (name.startsWith(flow.hotfixPrefix)) return "hotfix";
  return null;
}

export function groupLocalBranches(branches: string[], flow: GitFlowConfig) {
  const features: string[] = [];
  const releases: string[] = [];
  const hotfixes: string[] = [];
  const other: string[] = [];
  for (const name of branches) {
    const kind = flowKindForBranch(name, flow);
    if (kind === "feature") features.push(name);
    else if (kind === "release") releases.push(name);
    else if (kind === "hotfix") hotfixes.push(name);
    else other.push(name);
  }
  return { features, releases, hotfixes, other };
}

export function groupRemoteBranches(refs: string[]) {
  const grouped = new Map<string, { ref: string; short: string }[]>();
  for (const ref of refs) {
    const index = ref.indexOf("/");
    if (index <= 0) continue;
    const remote = ref.slice(0, index);
    const short = ref.slice(index + 1);
    if (!short || short === "HEAD") continue;
    const list = grouped.get(remote) ?? [];
    list.push({ ref, short });
    grouped.set(remote, list);
  }
  return [...grouped.entries()].map(([remote, branches]) => ({ remote, branches }));
}

export function flowKindLabel(kind: GitFlowKind) {
  if (kind === "feature") return "Feature";
  if (kind === "release") return "Release";
  return "Hotfix";
}

export function stripFlowPrefix(name: string, flow: GitFlowConfig) {
  const prefixes = [flow.featurePrefix, flow.releasePrefix, flow.hotfixPrefix];
  const prefix = prefixes.find((value) => value && name.startsWith(value));
  if (!prefix) return name;
  return name.slice(prefix.length) || name;
}

export type FlowRole = "production" | "develop" | GitFlowKind;

export function flowRoleForBranch(name: string, flow: GitFlowConfig): FlowRole | null {
  if (name === flow.production) return "production";
  if (name === flow.develop) return "develop";
  return flowKindForBranch(name, flow);
}

export function flowRoleLabel(role: FlowRole | null) {
  if (role === "production") return "Production";
  if (role === "develop") return "Develop";
  if (role) return flowKindLabel(role);
  return null;
}

export function openGitFlowDialog(
  action: "init" | "start" | "finish",
  kind?: string,
  name?: string,
) {
  const status = useAppStore.getState().status;
  const flow = gitFlowOf(status);
  const currentKind = status?.branch ? flowKindForBranch(status.branch, flow) : null;
  const openDialog = useDialogStore.getState().openDialog;
  if (action !== "init" && !flow.initialized) {
    openDialog("gitFlowInit");
    return;
  }
  if (action === "init") {
    openDialog("gitFlowInit");
    return;
  }
  if (action === "start") {
    openDialog("gitFlowStart", { kind: kind ?? "feature" });
    return;
  }
  openDialog("gitFlowFinish", {
    kind: kind ?? currentKind ?? "feature",
    name: name ?? status?.branch ?? "",
  });
}
