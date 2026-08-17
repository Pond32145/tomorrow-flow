import { Plus, X } from "lucide-react";
import { useRef } from "react";
import { focusListItem } from "@/hooks/use-command-list";
import { useWorkspace } from "@/hooks/use-workspace";
import { colorFromName } from "@/lib/color";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";

export function RepoTabs() {
  const openTabs = useAppStore((s) => s.openTabs);
  const recents = useAppStore((s) => s.recents);
  const active = useAppStore((s) => s.repository?.path);
  const { openRepository, closeCurrentTab, chooseRepository } = useWorkspace();
  const rootRef = useRef<HTMLDivElement>(null);

  if (!openTabs || openTabs.length === 0) {
    return null;
  }

  return (
    <div
      ref={rootRef}
      data-repo-tabs
      className="flex h-8 items-stretch border-b border-border bg-sidebar"
      onKeyDown={(event) => {
        if (!rootRef.current) return;
        if (event.key === "ArrowRight" || event.key === "ArrowDown") {
          event.preventDefault();
          focusListItem(rootRef.current, 1);
          return;
        }
        if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
          event.preventDefault();
          focusListItem(rootRef.current, -1);
          return;
        }
        if (event.key === "Home") {
          event.preventDefault();
          focusListItem(rootRef.current, "home");
          return;
        }
        if (event.key === "End") {
          event.preventDefault();
          focusListItem(rootRef.current, "end");
        }
      }}
    >
      <div className="flex min-w-0 flex-1 overflow-x-auto">
        {openTabs.map((path) => {
          const recent = recents.find((item) => item.path === path);
          const name = recent?.name ?? path.split(/[\\/]/).filter(Boolean).at(-1) ?? path;
          const selected = path === active;
          return (
            <button
              key={path}
              type="button"
              data-list-item
              onClick={() => {
                if (!selected) void openRepository(path);
              }}
              className={cn(
                "group flex max-w-[180px] items-center gap-1.5 border-r border-border px-2.5 text-[12px]",
                selected ? "bg-background text-foreground" : "text-muted hover:bg-hover hover:text-foreground",
              )}
            >
              <span className="size-2 shrink-0 rounded-full" style={{ background: colorFromName(name) }} />
              <span className="truncate">{name}</span>
              {selected ? (
                <span
                  role="button"
                  tabIndex={0}
                  className="rounded p-0.5 text-muted hover:bg-hover hover:text-foreground"
                  onClick={(event) => {
                    event.stopPropagation();
                    void closeCurrentTab();
                  }}
                >
                  <X className="size-3" />
                </span>
              ) : (
                <span className="w-3.5" />
              )}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        className="flex w-8 items-center justify-center text-muted hover:bg-hover hover:text-foreground"
        onClick={() => void chooseRepository()}
        aria-label="Open repository"
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}
