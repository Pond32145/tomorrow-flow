import { StatusBadge } from "@/components/git/status-badge";
import { AuthorAvatar } from "@/components/git/ref-badge";
import { EmptyState } from "@/components/layout/empty-state";
import { DiffViewer } from "@/features/diff/diff-viewer";
import { useWorkspace } from "@/hooks/use-workspace";
import { formatAbsoluteTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useAppStore, type InspectorTab } from "@/stores/app-store";

const TABS: { id: InspectorTab; label: string }[] = [
  { id: "commit", label: "Commit" },
  { id: "changes", label: "Changes" },
  { id: "files", label: "File Tree" },
];

export function CommitDetail() {
  const detail = useAppStore((s) => s.commitDetail);
  const loading = useAppStore((s) => s.commitDetailLoading);
  const selectedFile = useAppStore((s) => s.selectedFile);
  const graph = useAppStore((s) => s.graph);
  const tab = useAppStore((s) => s.inspectorTab);
  const setInspectorTab = useAppStore((s) => s.setInspectorTab);
  const { selectFile, copyText, selectCommit } = useWorkspace();

  if (loading && !detail) {
    return <div className="p-4 text-[12.5px] text-muted">Loading commit…</div>;
  }

  if (!detail) {
    return <EmptyState title="Select a commit" description="Choose a commit from the graph to inspect it." />;
  }

  const { commit, body, files } = detail;
  const parents = graph.find((item) => item.sha === commit.sha)?.parents ?? [];

  return (
    <div className="flex h-full flex-col bg-panel">
      <div className="flex h-8 items-center gap-4 border-b border-border px-3">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setInspectorTab(item.id)}
            className={cn(
              "h-full text-[12.5px]",
              tab === item.id ? "border-b-2 border-accent text-foreground" : "text-muted hover:text-foreground",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "changes" ? (
        <div className="min-h-0 flex-1">
          <DiffViewer />
        </div>
      ) : tab === "files" ? (
        <FileList
          files={files}
          selectedPath={selectedFile?.source === "commit" ? selectedFile.path : null}
          onSelect={(path, originalPath) => {
            selectFile({ path, originalPath, source: "commit" });
            setInspectorTab("changes");
          }}
        />
      ) : (
        <div className="min-h-0 flex-1 overflow-auto">
          <div className="grid grid-cols-2 gap-6 border-b border-border px-4 py-3 text-[12.5px]">
            <PersonBlock title="Author" name={commit.authorName} email={commit.authorEmail} timestamp={commit.timestamp} />
            <PersonBlock title="Committer" name={commit.authorName} email={commit.authorEmail} timestamp={commit.timestamp} />
          </div>
          <div className="border-b border-border px-4 py-3 text-[12.5px]">
            <div className="flex flex-wrap gap-x-6 gap-y-1">
              <div>
                <span className="mr-2 text-[11px] uppercase tracking-[0.06em] text-muted">SHA</span>
                <button
                  type="button"
                  className="sha font-mono text-accent hover:underline"
                  onClick={() => void copyText(commit.sha, "SHA copied")}
                >
                  {commit.sha}
                </button>
              </div>
              {parents.length > 0 ? (
                <div>
                  <span className="mr-2 text-[11px] uppercase tracking-[0.06em] text-muted">Parents</span>
                  {parents.map((parent) => (
                    <button
                      key={parent}
                      type="button"
                      className="sha mr-2 font-mono text-accent hover:underline"
                      onClick={() => selectCommit(parent)}
                    >
                      {parent.slice(0, 7)}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            <div className="mt-3 text-[15px] font-medium text-accent">{commit.subject}</div>
            {body ? <p className="mt-2 whitespace-pre-wrap text-[12.5px] text-muted">{body}</p> : null}
          </div>
          <FileList
            files={files}
            selectedPath={selectedFile?.source === "commit" ? selectedFile.path : null}
            onSelect={(path, originalPath) => {
              selectFile({ path, originalPath, source: "commit" });
              setInspectorTab("changes");
            }}
          />
        </div>
      )}
    </div>
  );
}

function PersonBlock({
  title,
  name,
  email,
  timestamp,
}: {
  title: string;
  name: string;
  email: string;
  timestamp: number;
}) {
  return (
    <div>
      <div className="mb-1 text-[11px] uppercase tracking-[0.06em] text-muted">{title}</div>
      <div className="flex items-start gap-2">
        <AuthorAvatar name={name} email={email} className="size-8 text-[12px]" />
        <div>
          <div>{name}</div>
          <div className="text-muted">{email}</div>
          <div className="text-muted">{formatAbsoluteTime(timestamp)}</div>
        </div>
      </div>
    </div>
  );
}

function FileList({
  files,
  selectedPath,
  onSelect,
}: {
  files: { path: string; originalPath?: string | null; indexStatus: string }[];
  selectedPath: string | null;
  onSelect: (path: string, originalPath?: string | null) => void;
}) {
  if (files.length === 0) {
    return <div className="px-4 py-2 text-[12.5px] text-muted">No files changed.</div>;
  }
  return (
    <div className="overflow-auto">
      {files.map((file) => (
        <button
          key={file.path}
          type="button"
          onClick={() => onSelect(file.path, file.originalPath)}
          className={cn(
            "flex w-full items-center gap-2 px-4 py-0.5 text-left text-[12.5px] hover:bg-hover",
            selectedPath === file.path && "bg-selected",
          )}
        >
          <StatusBadge status={file.indexStatus} />
          <span className="truncate">{file.path}</span>
        </button>
      ))}
    </div>
  );
}
