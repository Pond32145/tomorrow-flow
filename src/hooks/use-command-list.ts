import { useCallback, useEffect, useState } from "react";

export function isTypingTarget(target: EventTarget | null) {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}

export function isChromeTarget(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    Boolean(target.closest("aside, header, footer, [data-repo-tabs]"))
  );
}

export function moveActiveIndex(current: number, count: number, key: string) {
  if (count <= 0) return 0;
  if (key === "ArrowDown") return Math.min(current + 1, count - 1);
  if (key === "ArrowUp") return Math.max(current - 1, 0);
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return current;
}

export function listNavDelta(key: string) {
  if (key === "ArrowDown" || key === "j") return 1 as const;
  if (key === "ArrowUp" || key === "k") return -1 as const;
  if (key === "Home") return "home" as const;
  if (key === "End") return "end" as const;
  return null;
}

export function isListNavKey(key: string) {
  return key === "ArrowDown" || key === "ArrowUp" || key === "Home" || key === "End";
}

export function useCommandList(count: number, resetKey?: unknown) {
  const [active, setActive] = useState(0);
  const selected = count === 0 ? 0 : Math.min(active, count - 1);

  useEffect(() => {
    setActive(0);
  }, [resetKey]);

  useEffect(() => {
    if (count === 0) {
      setActive(0);
      return;
    }
    setActive((value) => Math.min(value, count - 1));
  }, [count]);

  const onKeyDown = useCallback(
    (event: { key: string; preventDefault: () => void }) => {
      if (isListNavKey(event.key)) {
        event.preventDefault();
        setActive((value) => moveActiveIndex(value, count, event.key));
        return true;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        return "run" as const;
      }
      return false;
    },
    [count],
  );

  return { active: selected, setActive, onKeyDown };
}

export function focusListItem(root: HTMLElement, delta: number | "home" | "end") {
  const items = [...root.querySelectorAll<HTMLElement>("[data-list-item]")].filter(
    (item) => !item.hasAttribute("disabled") && item.tabIndex !== -2,
  );
  if (items.length === 0) return;
  const current = document.activeElement instanceof HTMLElement ? items.indexOf(document.activeElement) : -1;
  let next = 0;
  if (delta === "home") next = 0;
  else if (delta === "end") next = items.length - 1;
  else next = Math.min(Math.max((current < 0 ? 0 : current) + delta, 0), items.length - 1);
  items[next]?.focus();
}

export function handleFocusableListKey(event: KeyboardEvent, root: HTMLElement) {
  if (isTypingTarget(event.target) && event.target !== root) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return false;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return false;
  }
  if (event.key === "ArrowDown") {
    event.preventDefault();
    focusListItem(root, 1);
    return true;
  }
  if (event.key === "ArrowUp") {
    event.preventDefault();
    focusListItem(root, -1);
    return true;
  }
  if (event.key === "Home") {
    event.preventDefault();
    focusListItem(root, "home");
    return true;
  }
  if (event.key === "End") {
    event.preventDefault();
    focusListItem(root, "end");
    return true;
  }
  return false;
}
