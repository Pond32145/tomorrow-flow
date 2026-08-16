import { getCurrentWindow } from "@tauri-apps/api/window";
import { Copy, Minus, Square, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function WindowControls() {
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    const window = getCurrentWindow();
    let unlisten: (() => void) | undefined;
    void window.isMaximized().then(setMaximized);
    void window.onResized(async () => {
      setMaximized(await window.isMaximized());
    }).then((fn) => {
      unlisten = fn;
    });
    return () => unlisten?.();
  }, []);

  return (
    <div className="flex h-full shrink-0 items-stretch">
      <ChromeButton
        label="Minimize"
        onClick={() => void getCurrentWindow().minimize()}
      >
        <Minus className="size-3.5" />
      </ChromeButton>
      <ChromeButton
        label={maximized ? "Restore" : "Maximize"}
        onClick={() => void getCurrentWindow().toggleMaximize()}
      >
        {maximized ? <Copy className="size-3 rotate-90" /> : <Square className="size-3" />}
      </ChromeButton>
      <ChromeButton
        label="Close"
        danger
        onClick={() => void getCurrentWindow().close()}
      >
        <X className="size-3.5" />
      </ChromeButton>
    </div>
  );
}

function ChromeButton({
  label,
  danger,
  children,
  onClick,
}: {
  label: string;
  danger?: boolean;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        "inline-flex h-full w-11 items-center justify-center text-muted hover:text-foreground hover:bg-hover",
        danger && "hover:bg-danger hover:text-white",
      )}
    >
      {children}
    </button>
  );
}
