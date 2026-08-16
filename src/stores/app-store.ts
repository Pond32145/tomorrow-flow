import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  CommitDetail,
  CommitSummary,
  FileDiff,
  PlatformInfo,
  RecentRepository,
  RepoStatus,
  RepositoryInfo,
  SelectedFile,
  GraphCommit,
  StashEntry,
} from "@/types/git";

export type MainView = "changes" | "history";
export type InspectorTab = "commit" | "changes" | "files";
export type ChangesViewMode = "tree" | "list" | "path";

interface AppState {
  ready: boolean;
  platform: PlatformInfo | null;
  recents: RecentRepository[];
  repository: RepositoryInfo | null;
  status: RepoStatus | null;
  statusLoading: boolean;
  statusError: string | null;
  view: MainView;
  sidebarOpen: boolean;
  gitOutputOpen: boolean;
  diffSideBySide: boolean;
  changesViewMode: ChangesViewMode;
  pendingOperation: string | null;
  pendingPercent: number | null;
  pendingPhase: string | null;
  selectedFile: SelectedFile | null;
  commits: CommitSummary[];
  commitsLoading: boolean;
  commitsError: string | null;
  graph: GraphCommit[];
  graphLoading: boolean;
  stashes: StashEntry[];
  openTabs: string[];
  starred: Record<string, string[]>;
  inspectorTab: InspectorTab;
  selectedCommitSha: string | null;
  commitDetail: CommitDetail | null;
  commitDetailLoading: boolean;
  diffs: FileDiff[];
  diffLoading: boolean;
  diffError: string | null;
  setReady: (ready: boolean) => void;
  setPlatform: (platform: PlatformInfo) => void;
  setRecents: (recents: RecentRepository[]) => void;
  setRepository: (repository: RepositoryInfo | null) => void;
  setStatus: (status: RepoStatus | null) => void;
  setStatusLoading: (loading: boolean) => void;
  setStatusError: (error: string | null) => void;
  setView: (view: MainView) => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setGitOutputOpen: (open: boolean) => void;
  toggleGitOutput: () => void;
  setDiffSideBySide: (open: boolean) => void;
  setChangesViewMode: (mode: ChangesViewMode) => void;
  setPendingOperation: (operation: string | null) => void;
  setPendingProgress: (percent: number | null, phase?: string | null) => void;
  setSelectedFile: (file: SelectedFile | null) => void;
  setCommits: (commits: CommitSummary[]) => void;
  setCommitsLoading: (loading: boolean) => void;
  setCommitsError: (error: string | null) => void;
  setGraph: (graph: GraphCommit[]) => void;
  setGraphLoading: (loading: boolean) => void;
  setStashes: (stashes: StashEntry[]) => void;
  addOpenTab: (path: string) => void;
  removeOpenTab: (path: string) => void;
  toggleStar: (repoPath: string, branch: string) => void;
  setInspectorTab: (tab: InspectorTab) => void;
  setSelectedCommitSha: (sha: string | null) => void;
  setCommitDetail: (detail: CommitDetail | null) => void;
  setCommitDetailLoading: (loading: boolean) => void;
  setDiffs: (diffs: FileDiff[]) => void;
  setDiffLoading: (loading: boolean) => void;
  setDiffError: (error: string | null) => void;
  closeRepository: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      ready: false,
      platform: null,
      recents: [],
      repository: null,
      status: null,
      statusLoading: false,
      statusError: null,
      view: "history",
      sidebarOpen: true,
      gitOutputOpen: false,
      diffSideBySide: false,
      changesViewMode: "tree",
      pendingOperation: null,
      pendingPercent: null,
      pendingPhase: null,
      selectedFile: null,
      commits: [],
      commitsLoading: false,
      commitsError: null,
      graph: [],
      graphLoading: false,
      stashes: [],
      openTabs: [],
      starred: {},
      inspectorTab: "commit",
      selectedCommitSha: null,
      commitDetail: null,
      commitDetailLoading: false,
      diffs: [],
      diffLoading: false,
      diffError: null,
      setReady: (ready) => set({ ready }),
      setPlatform: (platform) => set({ platform }),
      setRecents: (recents) => set({ recents }),
      setRepository: (repository) => set({ repository }),
      setStatus: (status) => set({ status }),
      setStatusLoading: (statusLoading) => set({ statusLoading }),
      setStatusError: (statusError) => set({ statusError }),
      setView: (view) => set({ view, selectedFile: null, diffs: [], diffError: null }),
      setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      setGitOutputOpen: (gitOutputOpen) => set({ gitOutputOpen }),
      toggleGitOutput: () => set((state) => ({ gitOutputOpen: !state.gitOutputOpen })),
      setDiffSideBySide: (diffSideBySide) => set({ diffSideBySide }),
      setChangesViewMode: (changesViewMode) => set({ changesViewMode }),
      setPendingOperation: (pendingOperation) =>
        set({
          pendingOperation,
          pendingPercent: pendingOperation ? 0 : null,
          pendingPhase: pendingOperation ? "Starting" : null,
        }),
      setPendingProgress: (pendingPercent, pendingPhase) =>
        set((state) => ({
          pendingPercent,
          pendingPhase: pendingPhase ?? state.pendingPhase,
        })),
      setSelectedFile: (selectedFile) => set({ selectedFile, diffs: [], diffError: null }),
      setCommits: (commits) => set({ commits }),
      setCommitsLoading: (commitsLoading) => set({ commitsLoading }),
      setCommitsError: (commitsError) => set({ commitsError }),
      setGraph: (graph) => set({ graph }),
      setGraphLoading: (graphLoading) => set({ graphLoading }),
      setStashes: (stashes) => set({ stashes }),
      addOpenTab: (path) =>
        set((state) => {
          const openTabs = state.openTabs ?? [];
          return {
            openTabs: openTabs.includes(path) ? openTabs : [...openTabs, path],
          };
        }),
      removeOpenTab: (path) =>
        set((state) => ({ openTabs: (state.openTabs ?? []).filter((item) => item !== path) })),
      toggleStar: (repoPath, branch) =>
        set((state) => {
          const starred = state.starred ?? {};
          const current = starred[repoPath] ?? [];
          const next = current.includes(branch)
            ? current.filter((item) => item !== branch)
            : [...current, branch];
          return { starred: { ...starred, [repoPath]: next } };
        }),
      setInspectorTab: (inspectorTab) => set({ inspectorTab }),
      setSelectedCommitSha: (selectedCommitSha) =>
        set({ selectedCommitSha, selectedFile: null, diffs: [], commitDetail: null }),
      setCommitDetail: (commitDetail) => set({ commitDetail }),
      setCommitDetailLoading: (commitDetailLoading) => set({ commitDetailLoading }),
      setDiffs: (diffs) => set({ diffs }),
      setDiffLoading: (diffLoading) => set({ diffLoading }),
      setDiffError: (diffError) => set({ diffError }),
      closeRepository: () =>
        set({
          repository: null,
          status: null,
          statusError: null,
          selectedFile: null,
          commits: [],
          graph: [],
          stashes: [],
          selectedCommitSha: null,
          commitDetail: null,
          diffs: [],
          view: "history",
        }),
    }),
    {
      name: "tomorrow-flow-ui",
      version: 1,
      partialize: (state) => ({
        sidebarOpen: state.sidebarOpen,
        gitOutputOpen: state.gitOutputOpen,
        diffSideBySide: state.diffSideBySide,
        changesViewMode: state.changesViewMode,
        view: state.view,
        openTabs: state.openTabs,
        starred: state.starred,
        inspectorTab: state.inspectorTab,
      }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<AppState>;
        return {
          ...current,
          sidebarOpen: saved.sidebarOpen ?? current.sidebarOpen,
          gitOutputOpen: saved.gitOutputOpen ?? current.gitOutputOpen,
          diffSideBySide: saved.diffSideBySide ?? current.diffSideBySide,
          changesViewMode:
            saved.changesViewMode === "tree" || saved.changesViewMode === "list" || saved.changesViewMode === "path"
              ? saved.changesViewMode
              : current.changesViewMode,
          view: saved.view === "changes" || saved.view === "history" ? saved.view : current.view,
          openTabs: Array.isArray(saved.openTabs) ? saved.openTabs : current.openTabs,
          starred: saved.starred && typeof saved.starred === "object" ? saved.starred : current.starred,
          inspectorTab:
            saved.inspectorTab === "commit" || saved.inspectorTab === "changes" || saved.inspectorTab === "files"
              ? saved.inspectorTab
              : current.inspectorTab,
        };
      },
    },
  ),
);
