import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface CommandListItem {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  group?: string;
  disabled?: boolean;
}

export function CommandList({
  items,
  active,
  onActiveChange,
  onRun,
  empty = "No results",
  className,
  listId,
}: {
  items: CommandListItem[];
  active: number;
  onActiveChange: (index: number) => void;
  onRun: (item: CommandListItem) => void;
  empty?: ReactNode;
  className?: string;
  listId?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = items.length === 0 ? 0 : Math.min(active, items.length - 1);

  useEffect(() => {
    refs.current[selected]?.scrollIntoView({ block: "nearest" });
  }, [selected, items]);

  if (items.length === 0) {
    return (
      <div id={listId} role="listbox" className={cn("max-h-72 overflow-auto", className)}>
        <div className="px-2 py-3 text-[12.5px] text-muted">{empty}</div>
      </div>
    );
  }

  let lastGroup: string | undefined;

  return (
    <div
      id={listId}
      role="listbox"
      aria-activedescendant={`command-option-${items[selected].id}`}
      className={cn("max-h-80 overflow-auto", className)}
    >
      {items.map((item, index) => {
        const showGroup = Boolean(item.group && item.group !== lastGroup);
        lastGroup = item.group;
        return (
          <div key={item.id}>
            {showGroup ? (
              <div className="px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-muted">{item.group}</div>
            ) : null}
            <button
              ref={(node) => {
                refs.current[index] = node;
              }}
              id={`command-option-${item.id}`}
              type="button"
              role="option"
              aria-selected={index === selected}
              disabled={item.disabled}
              className={cn(
                "flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-[12.5px] hover:bg-hover",
                index === selected && "bg-selected text-foreground",
                item.disabled && "opacity-40",
              )}
              onMouseEnter={() => onActiveChange(index)}
              onClick={() => {
                if (!item.disabled) onRun(item);
              }}
            >
              <span className="min-w-0 truncate">{item.label}</span>
              {item.hint ? <span className="ml-3 shrink-0 text-muted">{item.hint}</span> : null}
            </button>
          </div>
        );
      })}
    </div>
  );
}
