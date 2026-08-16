import { Plus, X } from "lucide-react";
import { useWorkspace } from "@/hooks/use-workspace";
import { colorFromName } from "@/lib/color";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/stores/app-store";

export function RepoTabs() {
  const openTabs = useAppStore((s) => s.openTabs);
  const recents = useAppStore((s) => s.recents);
  const active = useAppStore((s) => s.repository?.path);
  const { openRepository, closeCurrentTab, chooseRepository } = useWorkspace();

  if (!openTabs || openTabs.length === 0) {
    return null;
  }

  return (
    <div className="flex h-8 items-stretch border-b border-border bg-sidebar">
      <div className="flex min-w-0 flex-1 overflow-x-auto">
        {openTabs.map((path) => {
          const recent = recents.find((item) => item.path === path);
          const name = recent?.name ?? path.split(/[\\/]/).filter(Boolean).at(-1) ?? path;
          const selected = path === active;
          return (
            <button
              key={path}
              type="button"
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
