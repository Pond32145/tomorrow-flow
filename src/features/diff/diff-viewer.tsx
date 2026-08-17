import { ChevronDown, ChevronRight, Columns2, Rows2 } from "lucide-react";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/layout/empty-state";
import { Button } from "@/components/ui/button";
import { useWorkspace } from "@/hooks/use-workspace";
import { highlightLine, languageFromPath } from "@/lib/highlight";
import { fileName, parentPath } from "@/lib/format";
import { hunkToPatch } from "@/lib/patch";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";
import type { DiffHunk, DiffLine, FileDiff, FileSource } from "@/types/git";

function sourceLabel(source: FileSource): string {
  switch (source) {
    case "staged":
      return "Staged";
    case "unstaged":
      return "Unstaged";
    case "untracked":
      return "Untracked";
    case "commit":
      return "Commit";
  }
}

type SideRow = { left?: DiffLine; right?: DiffLine };

function buildSideBySide(hunk: DiffHunk): SideRow[] {
  const rows: SideRow[] = [];
  const deletes: DiffLine[] = [];
  const adds: DiffLine[] = [];

  function flush() {
    const count = Math.max(deletes.length, adds.length);
    for (let index = 0; index < count; index += 1) {
      rows.push({ left: deletes[index], right: adds[index] });
    }
    deletes.length = 0;
    adds.length = 0;
  }

  for (const line of hunk.lines) {
    if (line.kind === "delete") {
      deletes.push(line);
    } else if (line.kind === "add") {
      adds.push(line);
    } else {
      flush();
      rows.push({ left: line, right: line });
    }
  }
  flush();
  return rows;
}

function DiffCell({
  line,
  language,
  side,
}: {
  line?: DiffLine;
  language?: string;
  side: "old" | "new";
}) {
  const kind = line?.kind;
  const number = side === "old" ? line?.oldNumber : line?.newNumber;
  return (
    <div
      className={cn(
        "grid min-w-0 grid-cols-[44px_minmax(0,1fr)] font-mono text-[12px] leading-[20px]",
        kind === "add" && "bg-[rgb(77_154_110_/_0.12)]",
        kind === "delete" && "bg-[rgb(196_92_92_/_0.12)]",
        !line && "bg-transparent",
      )}
    >
      <span className="select-none pr-2 text-right text-[10.5px] text-muted">{number ?? ""}</span>
      {line ? (
        <pre
          className={cn(
            "diff-line overflow-x-auto whitespace-pre pr-3",
            kind === "add" && "text-success",
            kind === "delete" && "text-danger",
            kind === "meta" && "text-muted",
          )}
        >
          <span className="inline-block w-3 select-none text-muted">
            {kind === "add" ? "+" : kind === "delete" ? "-" : kind === "meta" ? "\\" : " "}
          </span>
          <span dangerouslySetInnerHTML={{ __html: highlightLine(line.content, language) }} />
        </pre>
      ) : (
        <span className="bg-[rgb(128_128_128_/_0.06)]" />
      )}
    </div>
  );
}

function HunkView({
  hunk,
  language,
  diff,
  canStage,
  staged,
  sideBySide,
}: {
  hunk: DiffHunk;
  language?: string;
  diff: FileDiff;
  canStage: boolean;
  staged: boolean;
  sideBySide: boolean;
}) {
  const [open, setOpen] = useState(true);
  const { applyHunk } = useWorkspace();
  const rows = useMemo(() => (sideBySide ? buildSideBySide(hunk) : null), [hunk, sideBySide]);

  return (
    <div className="border-b border-border last:border-b-0">
      <div className="flex items-center gap-1 bg-background px-2 py-1">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="flex min-w-0 flex-1 items-center gap-1 font-mono text-[11px] text-muted hover:text-foreground"
        >
          {open ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
          <span className="truncate">{hunk.header}</span>
        </button>
        {canStage ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void applyHunk(hunkToPatch(diff, hunk), staged)}
          >
            {staged ? "Unstage hunk" : "Stage hunk"}
          </Button>
        ) : null}
      </div>
      {open && !sideBySide
        ? hunk.lines.map((line, index) => (
            <div
              key={`${hunk.oldStart}-${hunk.newStart}-${index}`}
              className={cn(
                "grid grid-cols-[44px_44px_minmax(0,1fr)] font-mono text-[12px] leading-[20px]",
                line.kind === "add" && "bg-[rgb(77_154_110_/_0.12)]",
                line.kind === "delete" && "bg-[rgb(196_92_92_/_0.12)]",
              )}
            >
              <span className="select-none pr-2 text-right text-[10.5px] text-muted">
                {line.oldNumber ?? ""}
              </span>
              <span className="select-none pr-2 text-right text-[10.5px] text-muted">
                {line.newNumber ?? ""}
              </span>
              <pre
                className={cn(
                  "diff-line overflow-x-auto whitespace-pre pr-3",
                  line.kind === "add" && "text-success",
                  line.kind === "delete" && "text-danger",
                  line.kind === "meta" && "text-muted",
                )}
              >
                <span className="inline-block w-3 select-none text-muted">
                  {line.kind === "add" ? "+" : line.kind === "delete" ? "-" : line.kind === "meta" ? "\\" : " "}
                </span>
                <span dangerouslySetInnerHTML={{ __html: highlightLine(line.content, language) }} />
              </pre>
            </div>
          ))
        : null}
      {open && sideBySide
        ? rows?.map((row, index) => (
            <div
              key={`${hunk.oldStart}-${hunk.newStart}-split-${index}`}
              className="grid grid-cols-2 border-t border-border/60"
            >
              <div className="min-w-0 border-r border-border">
                <DiffCell line={row.left} language={language} side="old" />
              </div>
              <div className="min-w-0">
                <DiffCell line={row.right} language={language} side="new" />
              </div>
            </div>
          ))
        : null}
    </div>
  );
}

function FileDiffView({
  diff,
  canStage,
  staged,
  sideBySide,
  source,
}: {
  diff: FileDiff;
  canStage: boolean;
  staged: boolean;
  sideBySide: boolean;
  source?: FileSource;
}) {
  const language = useMemo(() => languageFromPath(diff.path), [diff.path]);
  const name = fileName(diff.path);
  const directory = parentPath(diff.path);
  const from = diff.oldPath ? fileName(diff.oldPath) : null;

  return (
    <div>
      <div className="sticky top-0 z-10 border-b border-border bg-panel px-3 py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          {source ? (
            <span
              className={cn(
                "shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em]",
                source === "staged" && "bg-[rgb(77_154_110_/_0.16)] text-success",
                source === "unstaged" && "bg-[rgb(196_154_77_/_0.16)] text-warning",
                source === "untracked" && "bg-hover text-muted",
                source === "commit" && "bg-hover text-muted",
              )}
            >
              {sourceLabel(source)}
            </span>
          ) : null}
          <span className="min-w-0 truncate text-[12.5px]">
            {from && from !== name ? (
              <>
                <span className="text-muted">{from}</span>
                <span className="text-muted"> → </span>
              </>
            ) : null}
            {name}
          </span>
        </div>
        {directory ? (
          <div className="mt-0.5 truncate font-mono text-[11px] text-muted" title={diff.path}>
            {directory}
          </div>
        ) : null}
      </div>
      {diff.isBinary ? (
        <div className="px-3 py-6 text-[12.5px] text-muted">Binary file not shown.</div>
      ) : diff.hunks.length === 0 ? (
        <div className="px-3 py-6 text-[12.5px] text-muted">
          This file has no line changes to display.
        </div>
      ) : (
        diff.hunks.map((hunk) => (
          <HunkView
            key={`${diff.path}-${hunk.header}`}
            hunk={hunk}
            language={language}
            diff={diff}
            canStage={canStage}
            staged={staged}
            sideBySide={sideBySide}
          />
        ))
      )}
    </div>
  );
}

export function DiffViewer() {
  const selectedFile = useAppStore((s) => s.selectedFile);
  const diffs = useAppStore((s) => s.diffs);
  const loading = useAppStore((s) => s.diffLoading);
  const error = useAppStore((s) => s.diffError);
  const sideBySide = useAppStore((s) => s.diffSideBySide);
  const setDiffSideBySide = useAppStore((s) => s.setDiffSideBySide);
  const canStage = selectedFile?.source === "staged" || selectedFile?.source === "unstaged";
  const staged = selectedFile?.source === "staged";

  if (!selectedFile) {
    return <EmptyState title="Select a file" description="Choose a file to inspect its diff." />;
  }

  if (loading) {
    return <div className="p-4 text-[12.5px] text-muted">Loading diff…</div>;
  }

  if (error) {
    return <EmptyState title="Could not load diff" description={error} />;
  }

  if (diffs.length === 0) {
    return <EmptyState title="No diff" description="This file has no textual changes to display." />;
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <div className="flex h-8 shrink-0 items-center justify-end gap-1 border-b border-border bg-panel px-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setDiffSideBySide(!sideBySide)}
        >
          {sideBySide ? <Rows2 className="size-3.5" /> : <Columns2 className="size-3.5" />}
          {sideBySide ? "Unified" : "Side by side"}
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {diffs.map((diff) => (
          <FileDiffView
            key={diff.path}
            diff={diff}
            canStage={canStage}
            staged={staged}
            sideBySide={sideBySide}
            source={selectedFile.source}
          />
        ))}
      </div>
    </div>
  );
}
