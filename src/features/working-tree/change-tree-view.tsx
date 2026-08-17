import { ChevronDown, ChevronRight } from "lucide-react";
import { useMemo, useState, type MouseEvent, type ReactNode } from "react";
import { FileKindIcon, FolderKindIcon } from "@/components/git/file-kind-icon";
import { StatusBadge } from "@/components/git/status-badge";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { useWorkspace } from "@/hooks/use-workspace";
import {
  buildChangeTree,
  collectTreeFiles,
  filterChangeEntries,
  filterChangeTree,
  type ChangeEntry,
  type ChangeTreeNode,
} from "@/lib/change-tree";
import { fileName, parentPath } from "@/lib/format";
import { revealLabel } from "@/lib/platform";
import { cn } from "@/lib/utils";
import { useAppStore, type ChangesViewMode } from "@/stores/app-store";
import type { FileSource } from "@/types/git";

function fileStatus(entry: ChangeEntry): string {
  if (entry.conflict) {
    return "U";
  }
  if (entry.source === "staged") {
    return entry.indexStatus;
  }
  return entry.worktreeStatus;
}

function discardFolder(files: ChangeEntry[], discardFiles: (paths: string[], mode: "unstaged" | "staged" | "untracked") => void) {
  const staged = files.filter((file) => file.source === "staged").map((file) => file.path);
  const unstaged = files.filter((file) => file.source === "unstaged").map((file) => file.path);
  const untracked = files.filter((file) => file.source === "untracked").map((file) => file.path);
  if (staged.length) {
    void discardFiles(staged, "staged");
  }
  if (unstaged.length) {
    void discardFiles(unstaged, "unstaged");
  }
  if (untracked.length) {
    void discardFiles(untracked, "untracked");
  }
}

function FileRow({
  file,
  depth = 0,
  layout,
  selected,
  onSelect,
}: {
  file: ChangeEntry;
  depth?: number;
  layout: ChangesViewMode;
  selected: boolean;
  onSelect: () => void;
}) {
  const platform = useAppStore((s) => s.platform);
  const { stageFiles, unstageFiles, discardFiles, copyText, revealRepoPath, openFile, ignorePaths, takeConflict } =
    useWorkspace();
  const status = fileStatus(file);
  const name = fileName(file.path);
  const directory = parentPath(file.path);
  const fromName = file.originalPath ? fileName(file.originalPath) : null;
  const tree = layout === "tree";

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <button
          type="button"
          data-list-item
          onClick={onSelect}
          title={file.originalPath ? `${file.originalPath} → ${file.path}` : file.path}
          style={tree ? { paddingLeft: 8 + depth * 14 } : undefined}
          className={cn(
            "group flex h-[22px] w-full items-center gap-1.5 text-left text-[12.5px] hover:bg-hover",
            tree ? "pr-2" : "px-2.5",
            selected && "bg-selected",
          )}
        >
          {tree ? <span className="inline-flex w-3 shrink-0" /> : null}
          <StatusBadge status={status} />
          <FileKindIcon path={file.path} />
          <span className="min-w-0 flex-1 truncate">
            {fromName && fromName !== name ? (
              <>
                <span className="text-muted line-through">{fromName}</span>
                <span className="text-muted"> → </span>
              </>
            ) : null}
            {layout === "path" ? file.path : name}
          </span>
          {layout === "list" && directory ? (
            <span className="max-w-[45%] shrink-0 truncate text-[11px] text-muted" title={directory}>
              {directory}
            </span>
          ) : null}
          {file.conflict ? null : file.source === "staged" ? (
            <span className="hidden shrink-0 group-hover:inline-flex">
              <Button
                variant="ghost"
                size="sm"
                onClick={(event) => {
                  event.stopPropagation();
                  void unstageFiles([file.path]);
                }}
              >
                Unstage
              </Button>
            </span>
          ) : (
            <span className="hidden shrink-0 group-hover:inline-flex">
              <Button
                variant="ghost"
                size="sm"
                onClick={(event) => {
                  event.stopPropagation();
                  void stageFiles([file.path]);
                }}
              >
                Stage
              </Button>
            </span>
          )}
        </button>
      </ContextMenuTrigger>
      <ContextMenuContent>
        {file.conflict ? (
          <>
            <ContextMenuItem onSelect={() => void openFile(file.path)}>Open to resolve</ContextMenuItem>
            <ContextMenuItem onSelect={() => void takeConflict(file.path, "ours")}>Take ours</ContextMenuItem>
            <ContextMenuItem onSelect={() => void takeConflict(file.path, "theirs")}>Take theirs</ContextMenuItem>
            <ContextMenuItem onSelect={() => void stageFiles([file.path])}>Mark as resolved</ContextMenuItem>
          </>
        ) : file.source === "staged" ? (
          <ContextMenuItem onSelect={() => void unstageFiles([file.path])}>Unstage</ContextMenuItem>
        ) : (
          <ContextMenuItem onSelect={() => void stageFiles([file.path])}>Stage</ContextMenuItem>
        )}
        {!file.conflict && file.source !== "staged" ? (
          <ContextMenuItem
            danger
            onSelect={() => void discardFiles([file.path], file.source === "untracked" ? "untracked" : "unstaged")}
          >
            Discard
          </ContextMenuItem>
        ) : null}
        {!file.conflict && file.source === "staged" ? (
          <ContextMenuItem danger onSelect={() => void discardFiles([file.path], "staged")}>
            Discard
          </ContextMenuItem>
        ) : null}
        {file.source === "untracked" ? (
          <ContextMenuItem onSelect={() => void ignorePaths([file.path])}>Add to .gitignore</ContextMenuItem>
        ) : null}
        <ContextMenuSeparator />
        <ContextMenuItem onSelect={() => void openFile(file.path)}>Open</ContextMenuItem>
        <ContextMenuItem onSelect={() => void revealRepoPath(file.path)}>
          {revealLabel(platform?.os ?? "linux")}
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => void copyText(file.path, "Path copied")}>Copy Path</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

function DirRow({
  node,
  depth,
  open,
  onToggle,
  source,
}: {
  node: Extract<ChangeTreeNode, { kind: "dir" }>;
  depth: number;
  open: boolean;
  onToggle: () => void;
  source: FileSource;
}) {
  const platform = useAppStore((s) => s.platform);
  const { stageFiles, unstageFiles, discardFiles, copyText, revealRepoPath } = useWorkspace();
  const files = collectTreeFiles(node);
  const paths = files.map((file) => file.path);

  function onStage(event: MouseEvent) {
    event.stopPropagation();
    if (source === "staged") {
      void unstageFiles(paths);
    } else {
      void stageFiles(paths);
    }
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <button
          type="button"
          onClick={onToggle}
          title={node.path}
          style={{ paddingLeft: 8 + depth * 14 }}
          className="group flex h-[22px] w-full items-center gap-1.5 pr-2 text-left text-[12.5px] hover:bg-hover"
        >
          {open ? (
            <ChevronDown className="size-3 shrink-0 text-muted" />
          ) : (
            <ChevronRight className="size-3 shrink-0 text-muted" />
          )}
          <FolderKindIcon open={open} />
          <span className="min-w-0 flex-1 truncate">{node.name}</span>
          <span className="hidden shrink-0 group-hover:inline-flex">
            <Button variant="ghost" size="sm" onClick={onStage}>
              {source === "staged" ? "Unstage" : "Stage"}
            </Button>
          </span>
        </button>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onSelect={() => (source === "staged" ? void unstageFiles(paths) : void stageFiles(paths))}>
          {source === "staged" ? "Unstage folder" : "Stage folder"}
        </ContextMenuItem>
        {source !== "commit" ? (
          <ContextMenuItem danger onSelect={() => discardFolder(files, discardFiles)}>
            Discard folder
          </ContextMenuItem>
        ) : null}
        <ContextMenuSeparator />
        <ContextMenuItem onSelect={() => void revealRepoPath(node.path)}>
          {revealLabel(platform?.os ?? "linux")}
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => void copyText(node.path, "Path copied")}>Copy Path</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

function TreeNodes({
  nodes,
  depth,
  source,
  collapsed,
  forceOpen,
  onToggle,
}: {
  nodes: ChangeTreeNode[];
  depth: number;
  source: FileSource;
  collapsed: Set<string>;
  forceOpen: boolean;
  onToggle: (path: string) => void;
}) {
  const selectedFile = useAppStore((s) => s.selectedFile);
  const { selectFile } = useWorkspace();

  return (
    <>
      {nodes.map((node) => {
        if (node.kind === "file") {
          return (
            <FileRow
              key={`${source}-${node.path}`}
              file={node.file}
              depth={depth}
              layout="tree"
              selected={selectedFile?.path === node.path && selectedFile.source === node.file.source}
              onSelect={() =>
                selectFile({
                  path: node.file.path,
                  originalPath: node.file.originalPath,
                  source: node.file.source,
                })
              }
            />
          );
        }

        const open = forceOpen || !collapsed.has(node.path);
        return (
          <div key={`${source}-dir-${node.path}`}>
            <DirRow node={node} depth={depth} open={open} onToggle={() => onToggle(node.path)} source={source} />
            {open ? (
              <TreeNodes
                nodes={node.children}
                depth={depth + 1}
                source={source}
                collapsed={collapsed}
                forceOpen={forceOpen}
                onToggle={onToggle}
              />
            ) : null}
          </div>
        );
      })}
    </>
  );
}

export function ChangeTreeSection({
  title,
  files,
  source,
  query = "",
  action,
  fill = false,
  emptyLabel,
}: {
  title: string;
  files: ChangeEntry[];
  source: FileSource;
  query?: string;
  action?: ReactNode;
  fill?: boolean;
  emptyLabel?: string;
}) {
  const mode = useAppStore((s) => s.changesViewMode);
  const selectedFile = useAppStore((s) => s.selectedFile);
  const { selectFile } = useWorkspace();
  const [open, setOpen] = useState(true);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const tree = useMemo(() => filterChangeTree(buildChangeTree(files), query), [files, query]);
  const list = useMemo(
    () =>
      filterChangeEntries(files, query).slice().sort((left, right) => left.path.localeCompare(right.path)),
    [files, query],
  );

  if (files.length === 0 && !fill) {
    return null;
  }

  function toggleDir(path: string) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  }

  const rows =
    files.length === 0
      ? null
      : mode === "tree"
        ? tree.length === 0
          ? null
          : (
              <TreeNodes
                nodes={tree}
                depth={0}
                source={source}
                collapsed={collapsed}
                forceOpen={query.trim().length > 0}
                onToggle={toggleDir}
              />
            )
        : list.length === 0
          ? null
          : list.map((file) => (
              <FileRow
                key={`${source}-${file.path}`}
                file={file}
                layout={mode}
                selected={selectedFile?.path === file.path && selectedFile.source === file.source}
                onSelect={() =>
                  selectFile({
                    path: file.path,
                    originalPath: file.originalPath,
                    source: file.source,
                  })
                }
              />
            ));

  const body =
    rows ?? (
      <div className="px-3 py-4 text-[12px] text-muted">
        {files.length === 0 ? (emptyLabel ?? "No files") : "No matching files"}
      </div>
    );

  return (
    <div className={cn(fill ? "flex h-full min-h-0 flex-col" : "border-b border-border")}>
      <div
        className={cn(
          "flex h-8 shrink-0 items-center gap-1 border-b border-border px-2",
          title === "Conflicts"
            ? "bg-danger/10"
            : source === "staged"
              ? "bg-success/10"
              : "bg-warning/10",
        )}
      >
        {fill ? (
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <span
              className={cn(
                "size-1.5 shrink-0 rounded-full",
                title === "Conflicts" ? "bg-danger" : source === "staged" ? "bg-success" : "bg-warning",
              )}
            />
            <span className="truncate text-[13px] font-semibold">{title}</span>
            <span className="rounded-sm bg-background/40 px-1 text-[11px] text-muted">{files.length}</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
          >
            {open ? (
              <ChevronDown className="size-3.5 shrink-0 text-muted" />
            ) : (
              <ChevronRight className="size-3.5 shrink-0 text-muted" />
            )}
            <span
              className={cn(
                "size-1.5 shrink-0 rounded-full",
                title === "Conflicts" ? "bg-danger" : source === "staged" ? "bg-success" : "bg-warning",
              )}
            />
            <span className="truncate text-[13px] font-semibold">{title}</span>
            <span className="rounded-sm bg-background/40 px-1 text-[11px] text-muted">{files.length}</span>
          </button>
        )}
        {action}
      </div>
      {fill || open ? (
        <div className={cn(fill && "min-h-0 flex-1 overflow-auto")}>{body}</div>
      ) : null}
    </div>
  );
}
