import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";
import { useGitOutputStore, type GitOutputEntry } from "@/stores/git-output-store";
import { toast } from "sonner";

function entryBody(entry: GitOutputEntry) {
  return [entry.stdout, entry.stderr].map((part) => part.trim()).filter(Boolean).join("\n");
}

export function GitOutputPanel() {
  const entries = useGitOutputStore((s) => s.entries);
  const clear = useGitOutputStore((s) => s.clear);
  const setGitOutputOpen = useAppStore((s) => s.setGitOutputOpen);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scroller.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [entries]);

  async function copy() {
    const text = entries
      .map((entry) => {
        const body = entryBody(entry);
        const status = `${entry.success ? "✓" : "✕"} Completed in ${formatDuration(entry.durationMs)}`;
        return body ? `${entry.command}\n${body}\n${status}` : `${entry.command}\n${status}`;
      })
      .join("\n\n");
    await navigator.clipboard.writeText(text || "");
    toast.success("Git output copied");
  }

  return (
    <section className="flex h-full min-h-0 flex-col bg-panel">
      <div className="flex h-8 shrink-0 items-center justify-between border-b border-border px-3">
        <div className="text-[12px] font-medium">Git Output</div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => void copy()}>
            Copy
          </Button>
          <Button variant="ghost" size="sm" onClick={clear}>
            Clear
          </Button>
          <Button variant="ghost" size="icon" aria-label="Close Git Output" onClick={() => setGitOutputOpen(false)}>
            <X className="size-3.5" />
          </Button>
        </div>
      </div>
      <div
        ref={scroller}
        className="min-h-0 flex-1 select-text overflow-auto px-3 py-2 font-mono text-[12px] leading-[18px]"
      >
        {entries.length === 0 ? (
          <div className="text-muted">$ git commands you run will appear here.</div>
        ) : (
          entries.map((entry) => {
            const body = entryBody(entry);
            return (
              <div key={entry.id} className="mb-3 last:mb-0">
                <div className="text-accent">{entry.command}</div>
                {body ? (
                  <pre
                    className={cn(
                      "whitespace-pre-wrap text-foreground",
                      !entry.success && "text-danger",
                    )}
                  >
                    {body}
                  </pre>
                ) : null}
                <div className={entry.success ? "text-success" : "text-danger"}>
                  {entry.success ? "✓" : "✕"} Completed in {formatDuration(entry.durationMs)}
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
